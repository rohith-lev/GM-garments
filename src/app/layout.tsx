import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

import { ToastProvider } from "@/components/ui/toast";
import { CartProvider } from "@/components/cart/cart-context";
import { CartSheet } from "@/components/cart/cart-sheet";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { appUrl } from "@/lib/env";
import { PRIMARY_LOCAL_KEYWORDS } from "@/lib/seo/keywords";

export const metadata: Metadata = {
  metadataBase: appUrl,
  title: {
    default: "GM Garments | Wholesale & Export Surplus Garments - Tirupur",
    template: "%s | GM Garments - Tirupur",
  },
  description:
    "Shop Tirupur export surplus garments, men's shirts, t-shirts, women's apparel, activewear, and combo deals directly from GM Garments at factory-direct prices.",
  keywords: PRIMARY_LOCAL_KEYWORDS,
  applicationName: "GM Garments",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "/",
    siteName: "GM Garments",
    title: "GM Garments | Wholesale & Export Surplus Garments - Tirupur",
    description:
      "Factory-direct Tirupur export surplus apparel, activewear, footwear, and combo bundles across India.",
    images: [
      {
        url: "/brand/gm-official-lockup.png",
        width: 1200,
        height: 630,
        alt: "GM Garments - Tirupur Export Surplus",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "GM Garments | Tirupur Export Surplus Store",
    description:
      "Factory-direct Tirupur export surplus apparel, activewear, and combo bundles.",
    images: ["/brand/gm-official-lockup.png"],
  },
  icons: {
    icon: "/brand/gm-logo.svg",
    apple: "/brand/gm-logo.svg",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#101116",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN" data-scroll-behavior="smooth" suppressHydrationWarning>
      <body suppressHydrationWarning>
        <a
          href="#main-content"
          className="sr-only z-[100] rounded-control bg-primary px-4 py-3 text-ink focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
        >
          Skip to main content
        </a>
        <CartProvider>
          <ToastProvider>
            {children}
            <CartSheet />
            <MobileBottomNav />
          </ToastProvider>
        </CartProvider>
      </body>
    </html>
  );
}
