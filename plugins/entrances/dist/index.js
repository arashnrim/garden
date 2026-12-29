import { fileURLToPath } from "node:url"

const MOTION = fileURLToPath(import.meta.resolve("@arashnrim/design/motion"))

// Quartz changes pages without reloading, so each page's lists are watched
// afresh, and the old page's are let go.
const script = `
  const motion = import(new URL("plugins/entrances/motion.js", window.quartzStaticUrl))
  document.addEventListener("nav", async () => {
    let left = false
    window.addCleanup(() => (left = true))
    const { entrances, observeEntrances } = await motion
    if (left) return
    window.addCleanup(observeEntrances({ ".page-listing .section-li": entrances.card }))
  })
`

export default function Entrances() {
  return {
    name: "Entrances",
    // Quartz skips a transformer that has nothing to transform with.
    htmlPlugins: () => [],
    externalResources: () => ({
      js: [{ script, contentType: "inline", loadTime: "beforeDOMReady", spaPreserve: true }],
      assets: [{ from: MOTION, to: "entrances/motion.js" }],
    }),
  }
}
