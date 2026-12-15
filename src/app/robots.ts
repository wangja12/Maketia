import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/env.ts";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Espaces privés et adresses techniques : rien à indexer.
        disallow: ["/tableau-de-bord", "/mes-achats", "/formation", "/merci", "/api", "/auth", "/a/", "/apercu", "/recu", "/releve"],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
