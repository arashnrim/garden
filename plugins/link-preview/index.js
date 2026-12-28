import {
  createLinkPreviews,
  LINK_PREVIEW_HEIGHT,
  LINK_PREVIEW_WIDTH,
} from "@arashnrim/design/link-preview"
import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { h } from "preact"

/*
 * Gives every note its own link preview, drawn by the design package. It's used
 * instead of @quartz-community/og-image, which can only use Google's fonts.
 */

const DIRECTORY = "link-previews"
const DEFAULT_IMAGE = `${DIRECTORY}/default.png`

/** The home page, folders without a note, and tags share the default image. */
const hasOwnImage = ({ filePath, slug }) => filePath !== undefined && slug !== "index"

const imagePath = (page) => (hasOwnImage(page) ? `${DIRECTORY}/${page.slug}.png` : DEFAULT_IMAGE)

// General Sans has no emoji, which some of the tag pages' titles start with.
const withoutEmoji = (title) =>
  title.replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").trim()

async function writeImage(ctx, file, image) {
  const destination = path.join(ctx.argv.output, file)
  await mkdir(path.dirname(destination), { recursive: true })
  await writeFile(destination, image)
  return destination
}

export default function LinkPreview() {
  // The same folder that installing the garden downloads General Sans to.
  let previews
  const getPreviews = () => (previews ??= createLinkPreviews("node_modules/.cache/general-sans"))

  async function writeNoteImage(ctx, page) {
    const { renderTitle } = await getPreviews()
    const image = await renderTitle(withoutEmoji(page.frontmatter.title), {
      before: { text: "Δ" },
      gap: 0.24,
    })
    return writeImage(ctx, imagePath(page), image)
  }

  return {
    // Quartz leaves its own preview tags out when a plugin has this name.
    name: "CustomOgImages",

    async *emit(ctx, content) {
      const { renderName } = await getPreviews()
      yield writeImage(ctx, DEFAULT_IMAGE, await renderName({ text: "Δ Delta" }))

      for (const [, { data }] of content) {
        if (hasOwnImage(data)) yield writeNoteImage(ctx, data)
      }
    },

    async *partialEmit(ctx, content, _resources, changeEvents) {
      const published = new Set(content.map(([, { data }]) => data.slug))
      for (const { type, file } of changeEvents) {
        if (type !== "delete" && file && published.has(file.data.slug) && hasOwnImage(file.data)) {
          yield writeNoteImage(ctx, file.data)
        }
      }
    },

    externalResources: ({ cfg }) => ({
      additionalHead: [
        (page) => {
          const image = new URL(imagePath(page), `https://${cfg.configuration.baseUrl}`).href
          return [
            h("meta", { property: "og:image", content: image }),
            h("meta", { property: "og:image:type", content: "image/png" }),
            h("meta", { property: "og:image:width", content: LINK_PREVIEW_WIDTH }),
            h("meta", { property: "og:image:height", content: LINK_PREVIEW_HEIGHT }),
            h("meta", { name: "twitter:image", content: image }),
          ]
        },
      ],
    }),
  }
}
