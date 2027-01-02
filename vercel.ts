import { globSync } from "node:fs"

// Folder pages, such as /technology/, keep their trailing slash, as Quartz's sitemap lists them.
const folders = globSync("content/**/")
  .map((folder) => folder.replaceAll("\\", "/").replace(/^content\/?/, ""))
  .filter(Boolean)

export const config = {
  cleanUrls: true,
  redirects: [
    {
      // A note's links are relative, so they break if its address ends in a slash.
      source: `/:path((?!(?:${folders.join("|")})/$).+)/`,
      destination: "/:path",
      permanent: true,
    },
  ],
}
