import type { MetadataRoute } from "next";
import { appUrl } from "@/lib/env";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/products", "/offers", "/policies"],
        disallow: ["/admin", "/api", "/account", "/checkout", "/login"],
      },
    ],
    sitemap: `${appUrl.origin}/sitemap.xml`,
  };
}
