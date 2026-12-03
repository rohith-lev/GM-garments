import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "./globals.css";

import { ToastProvider } from "@/components/ui/toast";
import { CartProvider } from "@/components/cart/cart-context";
import { CartSheet } from "@/components/cart/cart-sheet";
import { MobileBottomNav } from "@/components/layout/mobile-bottom-nav";
import { appUrl } from "@/lib/env";

export const metadata: Metadata = {
  metadataBase: appUrl,
  title: {
    default: "GM Garments | Wholesale Textile & Garment Solutions - Tirupur",
    template: "%s | GM Garments - Tirupur",
  },
  description:
    "GM Garments - Wholesale Textile & Garment Solutions, Tirupur. Wholesale & Retail export garments, surplus apparel, activewear, and textile solutions directly from Tirupur mills.",
  applicationName: "GM Garments",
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
  maximumScale: 1,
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
