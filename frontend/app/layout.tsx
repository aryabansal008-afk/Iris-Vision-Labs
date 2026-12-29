import type { Metadata, Viewport } from "next";
import { Inter, Manrope } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaRuntime } from "@/components/pwa-runtime";
import "./globals.css";
import GoogleAnalytics from "@/components/google-analytics";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.IRIS_SITE_URL ?? "https://iris-web-mqgj.onrender.com"),
  openGraph: { title: "IRIS, Vision Care Without Barriers", description: "A first step toward accessible preliminary vision screening, designed for a single device.", type: "website" },
  title: "IRIS, Vision Care Without Barriers",
  description:
    "A first step toward accessible preliminary vision screening, designed for a single device.",
};

export const viewport: Viewport = {
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f7f9fc" }, { media: "(prefers-color-scheme: dark)", color: "#0e1422" }],
  colorScheme: "light dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${manrope.variable}`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <GoogleAnalytics />
          <PwaRuntime />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
