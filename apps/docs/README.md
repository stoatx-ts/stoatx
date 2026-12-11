# Stoatx Documentation

The documentation site at https://stoatx-ts.github.io/stoatx/, built with [Starlight](https://starlight.astro.build/).

## Development

```bash
mise run dev:docs    # builds the packages, then starts the dev server
mise run build:docs  # builds the packages and the site into dist/
```

## Content

- **Guide**: Markdown pages in `src/content/docs/guide/`. Their order and groups are set in `sidebar` in `astro.config.ts`.
  Link between pages with the site's root, e.g. `[User Accounts](/stoatx/guide/user-accounts/)`: the build fails on broken links.
- **API reference**: generated on every build by [starlight-typedoc](https://starlight-typedoc.vercel.app/) from each
  package's `src/index.ts`, into `src/content/docs/docs/` (not committed). It always documents the current code.

## Versions

The site documents only the latest version of each package. Readers on older versions can tell what they have from
the `@since` tags: new public API is tagged with the version it was added in, and the API pages show it as "Since".
API without a tag has been there since 1.0.0, so it's available in every 1.x version.
CI checks this with `mise run api:since` (see `.github/scripts/check-since.mts`). Their editor also shows the doc
comments of the version they installed, and each package's `CHANGELOG.md` lists what changed.
