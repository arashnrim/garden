# AGENTS.md

## What this repo is

**Δ Delta** — Arash's personal digital garden, published at `garden.arash.codes`. It's a fork of
[Quartz v5](https://quartz.jzhao.xyz) (static site generator for Obsidian-style notes).

- `origin` → `arashnrim/garden` (this site). `upstream` → `jackyzha0/quartz` (the engine).
- The vast majority of day-to-day work is **content** (`content/`) and **site config**
  (`quartz.config.yaml`). The engine code in `quartz/` is upstream's; avoid editing it unless
  genuinely needed, since it makes upstream merges painful.
- `README.md` is Arash's own, not upstream's. Upgrades must keep it.
- `CHANGELOG.md`, `.changeset/`, `docs/`, `CODE_OF_CONDUCT.md` and most of `.github/` are upstream
  Quartz artefacts, not about this site.

## Layout

| Path                         | What it is                                                                           |
| ---------------------------- | ------------------------------------------------------------------------------------ |
| `content/`                   | The garden itself — an Obsidian vault (Markdown, ~190 notes)                         |
| `content/index.md`           | Homepage, with a hand-curated "what I've been up to" list                            |
| `content/tags/*.md`          | Tag landing pages that define the maturity/type taxonomy (see below)                 |
| `content/images/`            | Attachments, embedded with `![[file.png]]`                                           |
| `content/templates/`         | Obsidian Templater templates (not real notes — contains `<% tp.* %>` syntax)         |
| `quartz.config.yaml`         | **The site config**: title, baseUrl, analytics, theme, colours, fonts, plugin layout |
| `quartz.config.default.yaml` | Upstream's default config — reference only; diff against it to see customisations    |
| `plugins/link-preview/`      | Our own plugin: draws each note's link preview with `@arashnrim/design`              |
| `plugins/entrances/`         | Our own plugin: eases the lists on folder and tag pages into place                   |
| `plugins/link-marks/`        | Our own plugin: marks links to other sites (↗), the blog (fn()) and so on            |
| `plugins/site-metadata/`     | Our own plugin: the garden's name for search engines, and a home screen icon         |
| `quartz/`                    | Upstream engine (build pipeline, CLI, components, styles)                            |
| `scripts/`                   | Our own scripts, e.g. `upgrade-quartz.mjs`                                           |
| `quartz/static/fonts/`       | Symlinks to JetBrains Mono (in `@arashnrim/design`) and General Sans (see below)     |
| `public/`                    | Build output (gitignored)                                                            |
| `.quartz/plugins/`           | Installed community plugins cache (gitignored)                                       |

## Content conventions

- **Filenames are kebab-case slugs** (e.g. `address-resolution-protocol.md`); the human title
  lives in frontmatter `title:`. The Templater template enforces this.
- **Frontmatter**, in this order: `title`, `created`, `modified` (optional), `tags`, then anything
  specific to the note (e.g. `author`). Use `created`, not Quartz's `date` alias. Dates are
  `YYYY-MM-DD`, without a time. Without `modified`, Quartz shows the created date as the modified
  date. Index and tag pages usually only have a `title`. New notes from the template get `title`,
  `created` and `spark`.
- **Links are Obsidian wikilinks**: `[[slug]]` or `[[slug|display text]]`, linking by filename
  slug, not path. Callouts (`> [!info]`), footnotes, and `![[embeds]]` are used.
- **Tags are a maturity + type taxonomy**, defined in `content/tags/`:
  - Maturity: `spark` (raw, new) → `ember` (developed, unfinished) → `beacon` (finalised)
  - Type/role: `knowledge` (factual), `north-star` (foundational, cross-cutting), `blog` (drafts
    for blog.arash.codes), `thoughts`, `reflection`
- Notes are grouped in topical folders (`technology/networking`, `mathematics/statistics`,
  `social`, `projects`, …). Folder placement drives the Explorer.
- British English (`locale: en-GB`) and the author's own voice — when editing prose, preserve
  tone; don't "polish" it into something generic.
- `encrypted-pages` and `unlisted-pages` plugins are enabled (frontmatter `password:` encrypts a
  page). `explicit-publish` is **off**, so every note in `content/` is published unless
  unlisted/encrypted. `private/` is gitignored.

## Commands

The project uses **pnpm** (`packageManager: pnpm@12.31.0`, `pnpm-lock.yaml`; Node ≥ 22.22,
`.node-version` = 22.22.1). `npx` isn't on PATH in this environment — use `pnpm exec` / `pnpm`.

```bash
pnpm install
pnpm quartz build --serve     # local preview at http://localhost:8080 (prebuild installs plugins)
pnpm quartz build             # build to public/
pnpm test                     # tsx --test (engine unit tests)
pnpm exec tsc --noEmit        # typecheck
```

Known gotchas (as of 2026-12-20):

- `tsc --noEmit` currently fails with `Cannot find module 'mdast'` in `quartz/` — pnpm's strict
  layout doesn't hoist `@types/mdast`. Pre-existing, not caused by your change.

Formatting:

- Prettier covers the whole repo, `content/` included. A Husky pre-commit hook runs
  **lint-staged**, which formats only staged files and re-stages them, so commits are always
  formatted. No need to run `pnpm format` by hand before committing.
- `pnpm-lock.yaml` is in `.prettierignore` — pnpm owns its formatting.

## Deploy & CI

- Deployed on **Vercel** (`vercel.ts`: `cleanUrls`, and redirects from notes with a trailing slash).
  Pushing to `main` is what publishes.
- The workflows in `.github/workflows/` are upstream's and are all gated on
  `github.repository == 'jackyzha0/quartz'`, so **none of them run on this fork**. There is no CI
  safety net — build locally if you change config or engine code.
- Dependabot does run (weekly, grouped: `quartz-ecosystem`, `typescript`,
  `production-dependencies`). Majors of `preact`/`vfile`/`unified` are deliberately ignored.

## Git conventions

- Work on `main`. Content updates are committed as `feat: update content`; deps as
  `chore(deps): …`; breaking engine/structure changes with `!build: …` (conventional commits).
- Upgrade Quartz to upstream **release tags only** (e.g. `v5.6.0`), never the tip of `upstream/v5`; no
  new release means nothing to do. **Use `pnpm upgrade-quartz` (see `UPGRADING.md`), and never run
  `quartz upgrade` or `quartz restore` here**: they can empty `content/`.

## Site config notes

- Theme is a near-monochrome dark palette (light and dark modes are identical, both `#0a0a0a`
  backgrounds); code blocks use `rose-pine`.
- Link previews come from `plugins/link-preview/` instead of the og-image plugin, which can only use
  Google's fonts. It takes the name `CustomOgImages` so that Quartz leaves its default tags out.
  It's plain JavaScript kept in `dist/`, because Vercel runs `quartz plugin install`, which tries to
  compile any plugin without that folder.
- `plugins/entrances/` uses the shared animations from `@arashnrim/design/motion`, like the blog's
  cards. Notes stay still on purpose, since text that moves is hard to read. It's also plain
  JavaScript in `dist/`, for the same reason.
- `plugins/link-marks/` gives links in notes the same marks as the other sites (↗, `fn()`), using
  `@arashnrim/design/links` and its `links.css`. They replace Quartz's own icon, so `externalLinkIcon`
  is off. A link can opt out with `data-mark="none"` or `data-divider="none"`, or pick its tab with
  `data-tab="same"` or `data-tab="new"`, written as HTML.
- `plugins/site-metadata/` adds the home page's JSON-LD and the iPhone home screen icon to the page head,
  so `Head.tsx` can stay upstream's.
- Design tokens come from `@arashnrim/design` (shared with arash.codes and blog.arash.codes, pinned
  to a release tag). `quartz/styles/custom.scss` maps them onto Quartz's variables, so the mapped
  colours **override** `theme.colors` in `quartz.config.yaml`. Only `tokens.css` is used;
  `pnpm-workspace.yaml` marks its Astro peer as optional so Astro isn't installed.
- General Sans can't be kept in a repository under its licence, so the `prepare` script downloads it
  to `node_modules/.cache/general-sans/` on `pnpm install`. If the font goes missing, Quartz builds
  without it and doesn't say so; delete `node_modules` and reinstall to get it back.
- Analytics: self-hosted Umami at `analytics.arash.codes`.
- Many components are duplicated with `display: desktop-only` / `mobile-only` variants (ToC,
  graph, recent notes) — when changing one, check its twin.
- Footer links: GitHub, blog.arash.codes, guestbook.arash.codes, arash.codes.
