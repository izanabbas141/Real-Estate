import "@fontsource-variable/manrope";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/cormorant-garamond/500.css";
import "@fontsource/cormorant-garamond/500-italic.css";
import "@fontsource/cormorant-garamond/600.css";
import "@fontsource/noto-naskh-arabic/400.css";
import "@fontsource/noto-naskh-arabic/600.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { ChatPanel } from "@/components/chat";
import { CompareTray, Footer, Header } from "@/components/chrome";
import { Boot } from "@/components/ui";
export const metadata: Metadata = { metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"), title: { default: "MakanMap Pakistan: homes for sale and rent", template: "%s | MakanMap" }, description: "Search, compare and explore homes across Pakistan on a map, in 3D and in English, Urdu or Roman Urdu." };
export const viewport: Viewport = { themeColor: "#0d1614", interactiveWidget: "resizes-content" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body><a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[80] focus:bg-white focus:px-4 focus:py-2">Skip to content</a><Boot /><Header /><main id="main">{children}</main><Footer /><CompareTray /><ChatPanel /></body></html>;
}
