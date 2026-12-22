import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import { BRAND } from "@/config/brand";
import { Providers } from "@/components/layout/providers";
import { STORAGE_KEY } from "@/stores/app-store";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: `${BRAND.name}: ${BRAND.product}`, template: `%s | ${BRAND.name}` },
  description: `${BRAND.tagline} Investor demo with simulated data.`,
};

/** Runs before first paint so the saved theme never flashes. */
const themeScript = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(STORAGE_KEY)})||"{}");if(s.theme==="light")document.documentElement.classList.add("light")}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[100] focus:rounded-md focus:bg-accent focus:px-3 focus:py-2 focus:text-accent-fg">Skip to content</a>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
