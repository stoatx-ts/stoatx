/**
 * Fails when public API that isn't in a package's latest release has no `@since` tag.
 *
 * The docs show the newest version of each major, so `@since` is how readers on an older minor
 * know a feature isn't available to them yet. For each published package this compares the type
 * declarations in dist/ (run the build first) with the ones of the version in its package.json,
 * downloaded from npm: exports, class and interface members, enum members, and properties of
 * object types. Anything new needs `@since` with a version after that release, on itself or
 * on what contains it.
 *
 * Usage: node .github/scripts/check-since.mts [--base <package>@<version>]...
 *   --base compares a package with another release, e.g. --base @stoatx/client@1.0.0.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import ts from "typescript";

const ROOT = join(import.meta.dirname, "..", "..");

interface ApiItem {
  /** e.g. "Client", "Client.login", "Permission.ViewChannel" */
  name: string;
  since: string | undefined;
  /** Where to add the tag, for the report. */
  location: string;
}

/** Collects the public API of a declaration file, keyed by name. */
function readApi(file: string): Map<string, ApiItem> {
  const program = ts.createProgram([file], { noResolve: true, noLib: true, types: [] });
  const checker = program.getTypeChecker();
  const source = program.getSourceFile(file)!;
  const module = checker.getSymbolAtLocation(source);
  const api = new Map<string, ApiItem>();
  if (!module) return api;

  const sinceOf = (symbol: ts.Symbol) => {
    for (const declaration of symbol.declarations ?? []) {
      for (const tag of ts.getJSDocTags(declaration)) {
        if (tag.tagName.text !== "since") continue;
        const text = ts.getTextOfJSDocComment(tag.comment)?.trim();
        if (text) return text.split(/\s/)[0];
      }
    }
    return undefined;
  };
  const locationOf = (symbol: ts.Symbol) => {
    const declaration = symbol.declarations?.[0];
    if (!declaration) return "";
    const { line } = declaration.getSourceFile().getLineAndCharacterOfPosition(declaration.getStart());
    return `${declaration.getSourceFile().fileName}:${line + 1}`;
  };
  const isPrivate = (symbol: ts.Symbol) =>
    symbol.name.startsWith("#") ||
    symbol.name.startsWith("__") ||
    (symbol.declarations ?? []).some(
      (d) => ts.getCombinedModifierFlags(d as ts.Declaration) & ts.ModifierFlags.Private,
    );

  const add = (name: string, symbol: ts.Symbol, inheritedSince: string | undefined) => {
    const since = sinceOf(symbol) ?? inheritedSince;
    api.set(name, { name, since, location: locationOf(symbol) });
    return since;
  };

  for (const exported of checker.getExportsOfModule(module)) {
    let symbol = exported;
    if (symbol.flags & ts.SymbolFlags.Alias) {
      // Re-exports from other modules can't be resolved here (and aren't documented as ours).
      const target = checker.getAliasedSymbol(symbol);
      if (!target.declarations?.length) continue;
      symbol = target;
    }
    const since = add(exported.name, symbol, undefined);

    const members = new Map<string, ts.Symbol>();
    if (symbol.flags & (ts.SymbolFlags.Class | ts.SymbolFlags.Interface)) {
      symbol.members?.forEach((member, key) => members.set(String(key), member));
    }
    if (symbol.flags & (ts.SymbolFlags.Class | ts.SymbolFlags.Enum)) {
      symbol.exports?.forEach((member, key) => members.set(String(key), member));
    }
    // Properties of object types and constants, e.g. new options or flags.
    for (const declaration of symbol.declarations ?? []) {
      const type =
        ts.isTypeAliasDeclaration(declaration) || ts.isVariableDeclaration(declaration) ? declaration.type : undefined;
      if (!type || !ts.isTypeLiteralNode(type)) continue;
      for (const property of type.members) {
        const member = (property as ts.Node & { symbol?: ts.Symbol }).symbol;
        if (member) members.set(member.name, member);
      }
    }
    for (const [key, member] of members) {
      if (key === "__constructor" || key === "prototype" || isPrivate(member)) continue;
      add(`${exported.name}.${key}`, member, since);
    }
  }
  return api;
}

function compareVersions(a: string, b: string) {
  const parse = (v: string) => v.replace(/^v/, "").split(/[.-]/).slice(0, 3).map(Number);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) - (y[i] ?? 0);
  return 0;
}

/** The declaration file of a released version, from npm. */
function fetchReleasedTypes(name: string, version: string, dir: string): string | undefined {
  try {
    const tarball = execFileSync("npm", ["pack", `${name}@${version}`, "--silent", "--pack-destination", dir], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    }).trim();
    execFileSync("tar", ["-xzf", join(dir, tarball), "-C", dir]);
  } catch {
    return undefined;
  }
  const manifest = JSON.parse(readFileSync(join(dir, "package", "package.json"), "utf8"));
  const types = manifest.exports?.["."]?.types ?? manifest.types;
  return join(dir, "package", types);
}

const bases = new Map<string, string>();
const args = process.argv.slice(2);
for (let i = 0; i < args.length; i++) {
  const match = args[i] === "--base" && args[i + 1]?.match(/^(.+)@(\d[^@]*)$/);
  if (!match) {
    console.error(`Unknown argument: ${args[i]}. Usage: check-since.mts [--base <package>@<version>]...`);
    process.exit(2);
  }
  bases.set(match[1], match[2]);
  i++;
}

const config = JSON.parse(readFileSync(join(ROOT, "release-please-config.json"), "utf8"));
const problems: string[] = [];

for (const path of Object.keys(config.packages)) {
  const manifest = JSON.parse(readFileSync(join(ROOT, path, "package.json"), "utf8"));
  if (manifest.private) continue;
  const base = bases.get(manifest.name) ?? manifest.version;
  const types = manifest.exports?.["."]?.types ?? manifest.types;

  const dir = mkdtempSync(join(tmpdir(), "check-since-"));
  try {
    const released = fetchReleasedTypes(manifest.name, base, dir);
    if (!released) {
      console.log(`${manifest.name}: ${base} isn't on npm, skipping.`);
      continue;
    }
    const before = readApi(released);
    const after = readApi(join(ROOT, path, types));

    let added = 0;
    for (const item of after.values()) {
      if (before.has(item.name)) continue;
      added++;
      const where = item.location.replace(`${ROOT}/`, "");
      if (!item.since) {
        problems.push(`${manifest.name}: ${item.name} is new since ${base} and has no @since (${where})`);
      } else if (compareVersions(item.since, base) <= 0) {
        problems.push(
          `${manifest.name}: ${item.name} is new since ${base} but has @since ${item.since}, which isn't after it (${where})`,
        );
      }
    }
    console.log(`${manifest.name}: ${added} new API item(s) since ${base}.`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (problems.length) {
  console.error(`\n${problems.join("\n")}\n`);
  console.error(
    "Tag new public API with the version it will be released in, e.g. `@since 1.2.0`, in its doc comment in src/.\n" +
      "A tag on a class or interface covers its members. Line numbers are in the built dist/*.d.ts files.",
  );
  process.exit(1);
}
console.log("All new public API has @since.");
