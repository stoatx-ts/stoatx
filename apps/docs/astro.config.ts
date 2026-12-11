import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";
import { createStarlightTypeDocPlugin } from "starlight-typedoc";
const REPO = "https://github.com/stoatx-ts/stoatx";
const BASE = "/stoatx/";

// One TypeDoc instance per package. The output folders keep the API's URLs from the old site
// (/docs/client/...). Nothing is committed: the API pages are generated on every build.
const apiPackages = [
  { name: "@stoatx/client", dir: "client" },
  { name: "@stoatx/voice-node", dir: "voice-node" },
  { name: "@stoatx/voice-browser", dir: "voice-browser" },
  { name: "@stoatx/voice", dir: "voice" },
].map(({ name, dir }) => {
  const [plugin, sidebarGroup] = createStarlightTypeDocPlugin();
  return {
    sidebarGroup,
    plugin: plugin({
      entryPoints: [`../../packages/${dir}/src/index.ts`],
      tsconfig: `../../packages/${dir}/tsconfig.json`,
      output: `docs/${dir}`,
      sidebar: { label: name, collapsed: true },
      typeDoc: {
        excludeExternals: true,
        excludeInternal: true,
        excludePrivate: true,
        disableSources: true,
        readme: "none",
        // The package overview lives at /docs/<package>/, as on the old site.
        entryFileName: "index",
        // Overwrite the pages instead of deleting the folder first. A build that runs while the
        // dev server is up (e.g. `mise run ci`) would otherwise empty the dev server's API reference.
        // Pages of removed APIs stay until the folder is deleted; CI always starts without them.
        cleanOutputDir: false,
        parametersFormat: "table",
        enumMembersFormat: "table",
        typeDeclarationFormat: "table",
      },
    }),
  };
});

// The old site versioned the API at /docs/<version>/... and used capitalized page names. Only the
// latest API is documented now, so send those links to its pages, lowercased.
const redirectOldUrls = `(() => {
  const base = ${JSON.stringify(BASE)};
  const path = location.pathname;
  if (!path.startsWith(base + "docs")) return;
  const rest = path.slice(base.length + "docs/".length);
  const versioned = rest.match(/^\\d+\\.\\d+\\.\\d+(\\/.*)?$/);
  let target;
  if (rest === "") {
    target = base + "docs/client/";
  } else if (versioned) {
    const page = versioned[1] && versioned[1] !== "/" ? versioned[1] : "/client/";
    target = base + "docs" + page.toLowerCase();
  } else if (rest !== rest.toLowerCase()) {
    target = base + "docs/" + rest.toLowerCase();
  }
  if (target && target !== path) location.replace(target + location.search + location.hash);
})();`;

// Pages link to each other with the site's root (/stoatx/guide/...), which the links validator checks.
export default defineConfig({
  site: "https://stoatx-ts.github.io",
  base: BASE,
  integrations: [
    starlight({
      title: "Stoatx",
      description: "Documentation for @stoatx/client, the stoatx framework, and the Stoatx voice packages.",
      social: [
        { icon: "github", label: "GitHub", href: REPO },
        { icon: "comment-alt", label: "Support", href: "https://stt.gg/hREC9nfr" },
      ],
      editLink: { baseUrl: `${REPO}/edit/main/apps/docs/` },
      customCss: ["./src/styles/custom.css"],
      head: [{ tag: "script", content: redirectOldUrls }],
      sidebar: [
        {
          label: "Guide",
          items: [
            "guide/migrating-to-v1",
            {
              label: "Getting Started",
              items: [
                "guide/intro",
                "guide/installation-and-setup",
                "guide/events-and-managers",
                "guide/webhooks",
                "guide/browsers-and-runtimes",
                "guide/user-accounts",
                "guide/frameworks",
              ],
            },
            {
              label: "Creating Your First App",
              items: [
                "guide/creating-your-first-app/project-setup",
                "guide/creating-your-first-app/the-main-file",
                "guide/creating-your-first-app/event-handling",
                "guide/creating-your-first-app/creating-commands",
                "guide/creating-your-first-app/advanced-commands",
                "guide/creating-your-first-app/dependency-injection",
              ],
            },
            {
              label: "Voice",
              items: [
                "guide/voice/intro",
                "guide/voice/audio-player",
                "guide/voice/playing-audio",
                "guide/voice/browser",
              ],
            },
          ],
        },
        { label: "API Reference", items: apiPackages.map(({ sidebarGroup }) => sidebarGroup) },
      ],
      plugins: [...apiPackages.map(({ plugin }) => plugin), starlightLinksValidator()],
    }),
  ],
});
