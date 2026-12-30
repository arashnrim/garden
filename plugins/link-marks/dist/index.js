import { getLinkDefaults } from "@arashnrim/design/links"
import { visit } from "unist-util-visit"

const getText = (node) =>
  node.type === "text" ? node.value : (node.children ?? []).map(getText).join("")

const toCamelCase = (name) => name.replace(/-(.)/g, (_, letter) => letter.toUpperCase())

const markLinks = () => (tree) =>
  visit(tree, "element", ({ tagName, properties, ...node }) => {
    if (tagName !== "a" || typeof properties?.href !== "string") return

    const defaults = getLinkDefaults(
      properties.href,
      getText(node),
      "garden.arash.codes",
      properties.dataTab,
    )
    for (const [name, value] of Object.entries(defaults)) {
      // Raw HTML in a note arrives as `dataMark`, not `data-mark`.
      properties[toCamelCase(name)] ??= value
    }
  })

export default function LinkMarks() {
  return {
    name: "LinkMarks",
    htmlPlugins: () => [markLinks],
  }
}
