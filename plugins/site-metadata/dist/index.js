import { h } from "preact"

export default function SiteMetadata() {
  return {
    name: "SiteMetadata",
    // Quartz skips a transformer that has no transform to offer.
    htmlPlugins: () => [],
    externalResources: ({ cfg }) => {
      const { baseUrl, pageTitle } = cfg.configuration
      const structuredData = {
        "@context": "https://schema.org",
        "@type": "WebSite",
        name: pageTitle,
        alternateName: ["Delta", baseUrl],
        url: `https://${baseUrl}/`,
        publisher: {
          "@type": "Person",
          "@id": "https://arash.codes/#arash",
          name: "Arash Nur Iman",
          url: "https://arash.codes/",
        },
      }

      return {
        additionalHead: [
          h("link", { rel: "apple-touch-icon", href: "/static/icon.png" }),
          ({ slug }) =>
            slug === "index" &&
            h("script", {
              type: "application/ld+json",
              dangerouslySetInnerHTML: { __html: JSON.stringify(structuredData) },
            }),
        ],
      }
    },
  }
}
