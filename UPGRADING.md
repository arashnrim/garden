# Upgrading Quartz in Delta

How to pull a new upstream Quartz release (`jackyzha0/quartz`) into this fork.

**Only upgrade to release tags** (`v5.5.0`, `v5.6.0`, …), never to the tip of upstream's `v5` branch,
which carries unreleased work. No new release means nothing to do.

**Don't run `quartz upgrade` here.** It's the path Quartz recommends, but it can't finish on Delta,
and it leaves `content/` in a risky state when it fails. Use our own command instead:

```bash
pnpm upgrade-quartz
```

## Using `pnpm upgrade-quartz`

[`scripts/upgrade-quartz.mjs`](scripts/upgrade-quartz.mjs) finds the newest release and merges it in a
temporary checkout. It builds the site, runs the tests and `plugin doctor`, and tries the dev server,
then compares the results with the current version. Only if nothing got worse does it bring the upgrade
into this folder, as one merge commit with a [log](#log) entry. It takes about a minute, and never
pushes. Unfinished notes in `content/` are left alone; other changes must be committed first.

| Command                           | What it does                                                     |
| --------------------------------- | ---------------------------------------------------------------- |
| `pnpm upgrade-quartz --check`     | Only says whether there's a new release, and what to look at     |
| `pnpm upgrade-quartz --to v5.6.0` | Picks a release, which is the only way to get a new major one    |
| `pnpm upgrade-quartz --continue`  | Carries on after you've fixed something it stopped for           |
| `pnpm upgrade-quartz --accept`    | Carries on and finishes despite problems, noting them in the log |
| `pnpm upgrade-quartz --abort`     | Throws the attempt away                                          |

To commit with another Git identity, put it in `GIT`, as in `GIT=pip-git pnpm upgrade-quartz`.

It stops for conflicts it has no rule for, and for new problems. It **can't** choose which new default
settings to copy, or tell whether the site still looks right. It lists what to look at when it
finishes, so do that before pushing (steps [3](#3-update-the-config) and [4](#4-check) below).

## Why `quartz upgrade` doesn't work here

It also follows the `v5` branch rather than releases, which breaks the rule above.

The command moves `content/` away, runs `git pull --autostash upstream v5`, puts `content/` back,
runs `npm i`, then checks the config and plugins. On Delta:

- **It always conflicts when upstream has touched `package-lock.json`.** We deleted that file for
  pnpm, so Git asks what to do with it. `package.json` usually conflicts too.
- **It installs with npm.** Delta uses pnpm, and npm may not be installed at all.
- **A conflict sets a trap for `content/`.** The autostash records every note as deleted. Finishing
  _or_ aborting the merge then applies that, and the notes vanish from disk.

If you've already run it and hit the conflict:

- **Don't run `quartz restore`.** The backup is already gone by then, so it deletes `content/` and
  exits with an error.
- **Don't run `quartz sync --no-pull`**, which the error message suggests. It commits everything and
  force-pushes to `origin`, which publishes the site.
- Run `git merge --abort`, then `git restore content`. This brings back **committed** notes only: in
  testing it wiped an uncommitted edit, so copy any edited notes elsewhere first.
- Look at `git stash list` before popping or dropping anything. An older stash may be in there.

## Doing it by hand

The script follows these steps. Use them if it breaks, or to understand what it did.

### 1. Prepare

Commit or set aside all changes, and stop any running dev server. `git status` must be clean.

Then see whether there's a newer release than the last one in the [log](#log):

```bash
git fetch upstream --tags
```

```bash
git tag -l 'v5*' --sort=-v:refname | head -5
```

The commands below use `v5.6.0` as the new release and `v5.5.0` as the current one; swap in the real
ones. Read "Upgrading from …" for the versions involved:

```bash
git show v5.6.0:docs/getting-started/upgrading.md
```

For a big jump, rehearse in a fresh clone first.

### 2. Merge

```bash
git merge --no-commit --no-ff v5.6.0
```

Resolve the usual conflicts:

- `package-lock.json`: keep it deleted, with `git rm package-lock.json`.
- `package.json`: take upstream's dependency versions, unless ours is newer. Keep our pnpm scripts,
  `prepare`, `packageManager`, `lint-staged`, `husky` and `@arashnrim/design`. Leave
  `@capsizecss/metrics` and `generate-font-metrics` out (see [Gotchas](#gotchas)).
- `README.md`: keep ours, with `git checkout HEAD -- README.md`. It's about Delta, not Quartz.
- `pnpm-lock.yaml`: never edit it by hand. Regenerate it:

```bash
pnpm install --no-frozen-lockfile
```

If pnpm refuses a version for being too new, see `minimumReleaseAgeExclude` in `pnpm-workspace.yaml`.

### 3. Update the config

`quartz.config.yaml` doesn't use `extends`, so upstream's new defaults never arrive by themselves and
Git won't flag them. See what changed and decide what to copy:

```bash
git diff v5.5.0 v5.6.0 -- quartz.config.default.yaml
```

### 4. Check

- `pnpm quartz build` finishes.
- `pnpm start` **stays up for at least 15 seconds** and rebuilds when a note changes. A passing build
  doesn't prove this.
- `pnpm quartz plugin doctor` shows nothing beyond the three known errors below.
- `pnpm test` shows no failures beyond the known ones below.
- `custom.scss` still works, since it relies on upstream's markup. Look at `/media/the-theatre`
  (callouts in lists), `/technology/programming/class` (code blocks) and the homepage on a phone-sized
  screen (boxed links). Check Safari too: it has had bugs that Chromium didn't show.

### 5. Commit and publish

```bash
git commit -m "build: upgrade quartz to v5.6.0"
```

Pushing `main` publishes the site. To undo a pushed upgrade, use `git revert -m 1 <merge>`. Before the
next upgrade, revert that revert, or Git will treat the old changes as already merged.

## Gotchas

- **`@capsizecss/metrics` crashes the dev server.** It arrived in 5.6.0, and the script
  leaves it out. `quartz build --serve` watches `**/*.ts`,
  including in `node_modules`, and this package has about 10,000 of those files. The server dies with
  `EMFILE: too many open files, watch`. Only an upstream maintenance script and its tests use it. If
  the error returns, look for another new dependency with lots of `.ts` files.
- **`plugin doctor` reports three "configured twice" errors**, for table-of-contents, graph and
  recent-notes. They're our desktop and mobile variants, so don't "fix" them.
- **`tsc --noEmit` fails on `mdast`.** That predates the upgrade.
- **Some engine tests fail here anyway.** In December 2026 it was 7 of 686 on 5.5.0, and 10 of 778
  in the trial below. Compare names, not totals:
  - `installPlugin`, `buildPluginAsync` and `plugin install --latest …`
  - `componentResources.emit`, `config-loader.extends`, `dispatcher.emit` and (trial only) `parallelRender`
  - `metric-adjusted fallback fonts` and the two tests in it (5.6 on), because we leave out
    `@capsizecss/metrics`. The script already ignores these

## Log

The newest entry is the current version. The script adds its own.

### 2026-12-29: v5.6.0

Upgraded from v5.5.0 with `pnpm upgrade-quartz`. Accepted with these problems:

- Tests that didn't fail before:
  - quartz/plugins/pageTypes/parallelRender.test.ts

That test fails to load with `ERR_INVALID_RETURN_PROPERTY_VALUE`, like `dispatcher.emit`, so it says
nothing about the site. It covers rendering in worker threads, which starts at about 300 pages.

The only visible change found was in code blocks: comments and some variables are now italic. The
colours are the same.

New default settings that weren't copied over:

- `order: 60` for syntax highlighting (ours is 20), which only makes builds faster.
- Tables of contents on folder and tag pages, by excluding `graph` and `backlinks` there instead of
  clearing the right sidebar.

### Before the script: v5.5.0

Delta had v5.5.0 plus the three upstream commits that followed it (two docs changes and a layout
breakpoint fix), up to `304d5e1f`.

### 2026-12-22: trial of unreleased 5.6 work, rolled back

Merged `749e5d0f` (55 commits past `304d5e1f`) locally, then undid it before pushing, because it wasn't
a release. What it showed, for when 5.6 comes out:

- `quartz upgrade` failed in a throwaway clone as described above. The plain Git merge worked.
- Syntax highlighting 2.x switches to a new engine, Opal. To keep rose-pine, set `engine: shiki` in the
  plugin's options. Upstream also advises moving it from `order: 20` to `order: 60`.
- With those changes, all 193 pages had the same text and links as before. Callouts, code blocks, fonts
  and the mobile homepage looked right in Chromium. Safari wasn't checked.
- The `parallelRender` test file newly failed, with the same module-loading error as `dispatcher.emit`.
  It covers rendering in worker threads, which upstream uses from about 300 pages; Delta has about 190.
- Optional: a table of contents on folder and tag pages. Replace `positions: right: []` under
  `layout.byPageType` for `folder` and `tag` with `graph` and `backlinks` in `exclude`.
