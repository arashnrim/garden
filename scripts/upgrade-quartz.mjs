#!/usr/bin/env node
/**
 * Upgrades Delta to a new Quartz release. Use this instead of `quartz upgrade` (see UPGRADING.md).
 *
 * All the work happens in a temporary Git worktree. This folder only changes at the very end, by a
 * fast-forward, once every check has passed. It never pushes.
 *
 *   pnpm upgrade-quartz              upgrade to the newest release
 *   pnpm upgrade-quartz --check      only say what's new
 *   pnpm upgrade-quartz --to v5.6.0  upgrade to a particular release
 *   pnpm upgrade-quartz --continue   carry on after fixing something in the temporary checkout
 *   pnpm upgrade-quartz --accept     carry on, and finish even if checks report problems
 *   pnpm upgrade-quartz --abort      throw the attempt away
 *
 * Set GIT to use another Git command, e.g. `GIT=pip-git pnpm upgrade-quartz`.
 */
import { spawn, spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import fs from "node:fs"
import net from "node:net"
import os from "node:os"
import path from "node:path"
import { setTimeout as sleep } from "node:timers/promises"
import { fileURLToPath } from "node:url"
import { parseArgs } from "node:util"
import semver from "semver"

const UPSTREAM_URL = "https://github.com/jackyzha0/quartz.git"
// Upstream additions we leave out: this package's ~10,000 .ts files crash the dev server (EMFILE)
const LEFT_OUT = {
  dependencies: ["@capsizecss/metrics"],
  devDependencies: ["@capsizecss/metrics"],
  scripts: ["generate-font-metrics"],
}
// These tests need that package, so they can't pass here
const EXPECTED_FAILURES = [
  "the committed metrics table is what the generator produces (npm run generate-font-metrics)",
  "the table matches @capsizecss/metrics",
  "metric-adjusted fallback fonts",
]
const DEPENDENCY_FIELDS = ["dependencies", "devDependencies", "optionalDependencies"]
const DEV_SERVER_SECONDS = 15

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const work = path.join(
  fs.realpathSync(os.tmpdir()),
  `quartz-upgrade-${createHash("sha256").update(root).digest("hex").slice(0, 8)}`,
)
const checkout = path.join(work, "checkout")
const stateFile = path.join(work, "state.json")
const gitCommand = process.env.GIT || "git"

/** A problem we expect and can explain, as opposed to a bug in this script. */
class Stop extends Error {}

const step = (message) => console.log(`\n→ ${message}`)
const bullets = (items) => items.map((item) => `  - ${item}`).join("\n")

function run(command, args, { cwd = root, allowFailure = false, show = false } = {}) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
    stdio: show ? "inherit" : ["ignore", "pipe", "pipe"],
    env: { ...process.env, HUSKY: "0", NO_COLOR: "1", FORCE_COLOR: undefined },
  })
  if (result.error) throw new Stop(`Couldn't run ${command}: ${result.error.message}`)
  const output = `${result.stdout ?? ""}${result.stderr ?? ""}`
  if (result.status !== 0 && !allowFailure) {
    const tail = output.trim().split("\n").slice(-30).join("\n")
    throw new Stop(`\`${command} ${args.join(" ")}\` failed.\n${tail}`)
  }
  return { ok: result.status === 0, stdout: (result.stdout ?? "").trim(), output }
}

const git = (args, options) => run(gitCommand, args, options)
const inCheckout = (args, options) => git(args, { cwd: checkout, ...options })
const pnpm = (args, options) => run("pnpm", args, { cwd: checkout, ...options })
const lines = (text) => text.split("\n").filter(Boolean)
const readJson = (file) => JSON.parse(fs.readFileSync(file, "utf8"))
const saveState = (state) => fs.writeFileSync(stateFile, JSON.stringify(state, null, 2))
const packageAt = (ref) => JSON.parse(git(["show", `${ref}:package.json`]).stdout)

// --- Finding the release ---------------------------------------------------------------------------

function findReleases(wanted) {
  if (!git(["remote", "get-url", "upstream"], { allowFailure: true }).ok) {
    git(["remote", "add", "upstream", UPSTREAM_URL])
  }
  git(["fetch", "--quiet", "upstream", "--tags"])

  // Full releases only: no pre-releases
  const releases = (args) =>
    lines(git(["tag", "--list", "v*", ...args]).stdout)
      .filter((tag) => /^v\d+\.\d+\.\d+$/.test(tag))
      .sort(semver.rcompare)

  const current = releases(["--merged", "HEAD"])[0]
  if (!current) throw new Stop("Couldn't find which Quartz release this is based on.")
  const version = packageAt("HEAD").version
  if (`v${version}` !== current) {
    throw new Stop(
      `Git's history says Quartz ${current}, but package.json says ${version}. If an upgrade was ` +
        "reverted, revert that revert first: Git won't merge the same changes twice.",
    )
  }

  const all = releases([])
  if (wanted && !all.includes(wanted)) throw new Stop(`There's no release called ${wanted}.`)
  if (wanted && !semver.gt(wanted, current)) {
    throw new Stop(`${wanted} isn't newer than the current ${current}.`)
  }
  // A new major version is never picked automatically
  const target = wanted ?? all.find((tag) => semver.major(tag) === semver.major(current))
  const nextMajor = all.find((tag) => semver.major(tag) > semver.major(target))
  return { current, target, nextMajor }
}

// --- Merging ---------------------------------------------------------------------------------------

/** The newer of two version ranges, or ours when they can't be compared (e.g. a GitHub link). */
function newerRange(ours, theirs) {
  try {
    return semver.gt(semver.minVersion(theirs), semver.minVersion(ours)) ? theirs : ours
  } catch {
    return ours
  }
}

/** Three-way merge of package.json by key, which Git can only do by line. */
function mergePackage(base, ours, theirs) {
  const notes = []
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
  const isObject = (value) => value && typeof value === "object" && !Array.isArray(value)

  const pick = (b, o, t, label, isDependency) => {
    if (same(o, t) || same(b, t)) return o
    if (same(b, o)) return t
    if (isDependency) return o === undefined || t === undefined ? undefined : newerRange(o, t)
    notes.push(`package.json: upstream also changed \`${label}\`; kept ours`)
    return o
  }

  const merged = {}
  for (const key of new Set([...Object.keys(ours), ...Object.keys(theirs)])) {
    const [b, o, t] = [base[key], ours[key], theirs[key]]
    if (![b, o, t].every((value) => value === undefined || isObject(value))) {
      merged[key] = pick(b, o, t, key, false)
      continue
    }
    const isDependency = DEPENDENCY_FIELDS.includes(key)
    let names = [...new Set([...Object.keys(o ?? {}), ...Object.keys(t ?? {})])]
    if (isDependency) names.sort()
    names = names.filter((name) => !LEFT_OUT[key]?.includes(name))
    const entries = names
      .map((name) => [name, pick(b?.[name], o?.[name], t?.[name], `${key}.${name}`, isDependency)])
      .filter(([, value]) => value !== undefined)
    if (entries.length > 0) merged[key] = Object.fromEntries(entries)
  }
  return { merged, notes }
}

function merge(state) {
  const { target } = state
  const base = git(["merge-base", state.head, target]).stdout
  inCheckout(["merge", "--no-commit", "--no-ff", target], { allowFailure: true })
  if (!inCheckout(["rev-parse", "--verify", "MERGE_HEAD"], { allowFailure: true }).ok) {
    throw new Stop(`Git couldn't start merging ${target}.`)
  }

  const { merged, notes } = mergePackage(packageAt(base), packageAt(state.head), packageAt(target))
  state.notes.push(...notes)
  fs.writeFileSync(path.join(checkout, "package.json"), JSON.stringify(merged, null, 2) + "\n")
  inCheckout(["add", "package.json"])
  // We use pnpm. Its lockfile is regenerated below, so start from ours
  inCheckout(["rm", "--quiet", "--force", "--ignore-unmatch", "package-lock.json"])
  inCheckout(["checkout", state.head, "--", "pnpm-lock.yaml"])
}

function requireResolved() {
  const conflicts = lines(inCheckout(["diff", "--name-only", "--diff-filter=U"]).stdout)
  if (conflicts.length > 0) {
    throw new Stop(
      `These files need a decision from you:\n${bullets(conflicts)}\n\n` +
        `Fix and \`git add\` them in:\n  ${checkout}\n\nThen run \`pnpm upgrade-quartz --continue\`.`,
    )
  }
}

// --- Checking --------------------------------------------------------------------------------------

function build(output) {
  const result = pnpm(["quartz", "build", "-o", output], { allowFailure: true })
  const pages = fs.existsSync(output)
    ? fs.readdirSync(output, { recursive: true }).filter((file) => file.endsWith(".html"))
    : []
  return { ok: result.ok, output: result.output, pages }
}

function failingTests() {
  const { output } = pnpm(["exec", "tsx", "--test", "--test-reporter=tap"], { allowFailure: true })
  if (!/^# tests [1-9]/m.test(output))
    throw new Stop(`The tests didn't run.\n${output.slice(-2000)}`)
  const names = [...output.matchAll(/^\s*not ok \d+ - (.+)$/gm)].map((match) =>
    match[1].replaceAll(checkout + path.sep, ""),
  )
  return [...new Set(names)]
}

function doctorErrors() {
  const { output } = pnpm(["quartz", "plugin", "doctor"], { allowFailure: true })
  return lines(output)
    .map((line) => line.trim())
    .filter((line) => line.startsWith("✗"))
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer().once("error", reject)
    server.listen(0, () => {
      const { port } = server.address()
      server.close(() => resolve(port))
    })
  })
}

/** The dev server can crash after a successful build, so check it stays up and notices edits. */
async function devServerProblem() {
  const [port, wsPort] = [await freePort(), await freePort()]
  const args = ["quartz", "build", "--serve", "--port", port, "--wsPort", wsPort]
  const server = spawn("pnpm", [...args, "-o", path.join(work, "served")].map(String), {
    cwd: checkout,
    detached: true, // so the whole process group can be stopped
    env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: undefined },
  })
  let output = ""
  let running = true
  server.stdout.on("data", (data) => (output += data))
  server.stderr.on("data", (data) => (output += data))
  server.on("error", (error) => ((output += error.message), (running = false)))
  server.on("exit", () => (running = false))

  const page = () =>
    fetch(`http://localhost:${port}/`)
      .then((response) => (response.ok ? response.text() : undefined))
      .catch(() => undefined)
  const waitFor = async (condition, seconds) => {
    const end = Date.now() + seconds * 1000
    while (running && Date.now() < end) {
      if (await condition()) return true
      await sleep(500)
    }
    return false
  }
  const stop = () => {
    try {
      process.kill(-server.pid, "SIGTERM")
    } catch {
      // Already stopped
    }
  }
  process.once("exit", stop) // e.g. on Ctrl-C
  const problem = (message) => {
    const all = lines(output.trim())
    const errors = all.filter((line) => /error|EMFILE/i.test(line))
    return `${message}\n${(errors.length > 0 ? errors.slice(0, 5) : all.slice(-10)).join("\n")}`
  }

  const note = path.join(checkout, "content", "index.md")
  const original = fs.readFileSync(note, "utf8")
  try {
    if (!(await waitFor(page, 180))) return problem("The dev server didn't start.")
    const stableAt = Date.now() + DEV_SERVER_SECONDS * 1000
    await sleep(2000)
    fs.writeFileSync(note, `${original}\n\nupgrade-check-marker\n`)
    const rebuilt = await waitFor(async () => (await page())?.includes("upgrade-check-marker"), 60)
    if (running && !rebuilt) return problem("The dev server didn't pick up an edited note.")
    while (running && Date.now() < stableAt) await sleep(500)
    if (!running) return problem("The dev server crashed.")
  } finally {
    fs.writeFileSync(note, original)
    stop()
    process.off("exit", stop)
  }
}

function measure(name) {
  console.log("  building the site")
  const built = build(path.join(work, name))
  console.log("  running the tests")
  const tests = failingTests()
  console.log("  running plugin doctor")
  return { built, tests, doctor: doctorErrors() }
}

async function check(state) {
  const problems = []
  const { built, tests, doctor } = measure("after")
  const added = (now, before) => now.filter((item) => !before.includes(item))

  if (!built.ok) problems.push(`The build failed:\n${built.output.trim().slice(-2000)}`)
  const lost = added(state.before.pages, built.pages)
  if (built.ok && lost.length > 0) problems.push(`Pages went missing:\n${bullets(lost)}`)
  const newTests = added(tests, [...state.before.tests, ...EXPECTED_FAILURES])
  if (newTests.length > 0) problems.push(`Tests that didn't fail before:\n${bullets(newTests)}`)
  const newErrors = added(doctor, state.before.doctor)
  if (newErrors.length > 0) problems.push(`New plugin doctor errors:\n${bullets(newErrors)}`)

  console.log("  trying the dev server")
  const serverProblem = await devServerProblem()
  if (serverProblem) problems.push(serverProblem)

  const nodeVersion = fs.readFileSync(path.join(checkout, ".node-version"), "utf8").trim()
  const { engines } = readJson(path.join(checkout, "package.json"))
  if (engines?.node && !semver.satisfies(semver.coerce(nodeVersion), engines.node)) {
    problems.push(`Quartz now needs Node ${engines.node}, but .node-version says ${nodeVersion}.`)
  }

  const touched = inCheckout(["diff", "--name-only", state.head, "--", "content"]).stdout
  if (touched) problems.push(`The merge changed notes:\n${bullets(lines(touched))}`)
  return problems
}

// --- Reporting and finishing -----------------------------------------------------------------------

/** Things only a person can decide. None of them stop the upgrade, as nothing is published yet. */
function thingsToReview({ current, target, notes = [] }) {
  const review = [...notes]
  const file = "quartz.config.default.yaml"
  if (!git(["diff", "--quiet", current, target, "--", file], { allowFailure: true }).ok) {
    review.push(
      `New default settings. Copy over what you want: git diff ${current} ${target} -- ${file}`,
    )
  }
  const [before, after] = [packageAt(current), packageAt(target)]
  for (const field of DEPENDENCY_FIELDS) {
    for (const [name, range] of Object.entries(after[field] ?? {})) {
      const old = before[field]?.[name]
      if (!name.startsWith("@quartz-") || !old) continue
      const [from, to] = [semver.minVersion(old), semver.minVersion(range)]
      if (to.major > from.major) review.push(`${name} went from ${from} to ${to}, a major version`)
    }
  }
  const guide = "docs/getting-started/upgrading.md"
  if (!git(["diff", "--quiet", current, target, "--", guide], { allowFailure: true }).ok) {
    review.push(`Upstream's upgrade notes changed: git diff ${current} ${target} -- ${guide}`)
  }
  return review
}

function addLogEntry({ current, target }, problems) {
  const file = path.join(checkout, "UPGRADING.md")
  const text = fs.readFileSync(file, "utf8")
  const now = new Date()
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("-")
  const outcome =
    problems.length === 0
      ? "All checks passed."
      : `Accepted with these problems:\n\n${problems
          .map((problem) => `- ${problem.split("\n").slice(0, 12).join("\n").trim()}`)
          .join("\n")}`
  const entry = `### ${date}: ${target}\n\nUpgraded from ${current} with \`pnpm upgrade-quartz\`. ${outcome}\n`
  // Above the newest entry, but below the introduction
  const newest = text.indexOf("\n### ", text.search(/^## Log$/m)) + 1
  if (!/^## Log$/m.test(text) || newest === 0) {
    throw new Stop("UPGRADING.md has no `## Log` heading with entries to add to.")
  }
  fs.writeFileSync(file, `${text.slice(0, newest)}${entry}\n${text.slice(newest)}`)
}

function removeWork() {
  git(["worktree", "remove", "--force", checkout], { allowFailure: true })
  fs.rmSync(work, { recursive: true, force: true })
  git(["worktree", "prune"])
}

/** Unfinished notes are fine: they're never part of the merge. */
function requireClean() {
  const dirty = git(["status", "--porcelain", "--", ".", ":!content"]).stdout
  if (dirty) throw new Stop(`Commit or set aside these changes first:\n${dirty}`)
}

function requireSameCommit(state) {
  if (git(["rev-parse", "HEAD"]).stdout !== state.head) {
    throw new Stop(
      "This branch has new commits since the upgrade started. Run `pnpm upgrade-quartz --abort`, " +
        "then start again.",
    )
  }
}

function finish(state, problems) {
  // Again, as the checks take a while
  requireSameCommit(state)
  requireClean()
  step("Committing and bringing the upgrade into this folder")
  addLogEntry(state, problems)
  pnpm(["exec", "prettier", "--write", "package.json", "UPGRADING.md"])
  inCheckout(["add", "--all"])
  // The commit hook would reformat upstream's files, making the next merge harder
  inCheckout(["commit", "--no-verify", "-m", `build: upgrade quartz to ${state.target}`])
  const commit = inCheckout(["rev-parse", "HEAD"]).stdout
  git(["merge", "--ff-only", "--quiet", commit])
  removeWork()
  run("pnpm", ["install", "--frozen-lockfile"], { show: true })

  console.log(
    `\n✓ Upgraded Quartz from ${state.current} to ${state.target}. Nothing is pushed yet.`,
  )
  console.log("\nBefore you push:")
  console.log(
    bullets([
      ...thingsToReview(state),
      "Look at /media/the-theatre, /technology/programming/class and the homepage at phone size, " +
        "in Safari too",
    ]),
  )
  console.log(
    `\nTo undo it before pushing: git reset --keep ${state.head.slice(0, 8)} && pnpm install`,
  )
}

async function checkAndFinish(state, accept) {
  requireSameCommit(state)
  requireClean()
  requireResolved()
  step("Installing the new dependencies")
  pnpm(["install", "--no-frozen-lockfile"])
  step(`Checking ${state.target}`)
  const problems = await check(state)
  if (problems.length > 0) {
    console.log(`\nProblems found:\n\n${problems.join("\n\n")}`)
    if (!accept) {
      throw new Stop(
        `Nothing in this folder has changed. You can:\n${bullets([
          `fix it in ${checkout}, then run \`pnpm upgrade-quartz --continue\``,
          "take it as it is: `pnpm upgrade-quartz --accept`",
          "give up: `pnpm upgrade-quartz --abort`",
        ])}`,
      )
    }
  }
  finish(state, problems)
}

async function main() {
  const { values: options } = parseArgs({
    options: {
      check: { type: "boolean" },
      to: { type: "string" },
      continue: { type: "boolean" },
      accept: { type: "boolean" },
      abort: { type: "boolean" },
    },
  })

  if (options.abort) {
    removeWork()
    console.log("Threw the upgrade attempt away. This folder is as it was.")
    return
  }

  const inProgress = fs.existsSync(stateFile)
  if (options.continue || options.accept) {
    if (!inProgress) throw new Stop("There's no upgrade to continue.")
    await checkAndFinish(readJson(stateFile), options.accept)
    return
  }

  step("Looking for a new release")
  const { current, target, nextMajor } = findReleases(options.to)
  if (nextMajor) {
    console.log(`${nextMajor} is a new major version. To try it, add \`--to ${nextMajor}\`.`)
  }
  if (target === current) {
    console.log(`Already on the newest release, ${current}. Nothing to do.`)
    return
  }
  console.log(`${current} → ${target}`)
  if (options.check) {
    const review = thingsToReview({ current, target })
    if (review.length > 0) console.log(`\nWorth a look:\n${bullets(review)}`)
    return
  }

  if (inProgress) {
    throw new Stop("An upgrade is already in progress. Use --continue, --accept or --abort.")
  }
  if (!git(["symbolic-ref", "--quiet", "HEAD"], { allowFailure: true }).ok) {
    throw new Stop("You're not on a branch.")
  }
  requireClean()

  step("Setting up a temporary checkout")
  removeWork() // Leftovers from an attempt that never got going
  fs.mkdirSync(work, { recursive: true })
  const head = git(["rev-parse", "HEAD"]).stdout
  git(["worktree", "add", "--quiet", "--detach", checkout, head])
  let started = false
  try {
    pnpm(["install", "--frozen-lockfile"])
    step(`Recording how ${current} behaves, to compare against`)
    const { built, tests, doctor } = measure("before")
    if (!built.ok) {
      throw new Stop(`The site doesn't build even before upgrading:\n${built.output.slice(-2000)}`)
    }
    const state = {
      current,
      target,
      head,
      notes: [],
      before: { pages: built.pages, tests, doctor },
    }

    step(`Merging ${target}`)
    inCheckout(["reset", "--quiet", "--hard", head]) // In case the tests left anything behind
    merge(state)
    saveState(state)
    started = true
    await checkAndFinish(state, false)
  } finally {
    if (!started) removeWork()
  }
}

process.once("SIGINT", () => process.exit(130))
try {
  await main()
} catch (error) {
  if (!(error instanceof Stop)) throw error
  console.error(`\n✗ ${error.message}`)
  process.exitCode = 1
}
