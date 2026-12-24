import type { Metadata, Viewport } from "next";
import { Anton, Inter, Manrope } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { PwaRuntime } from "@/components/pwa-runtime";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const manrope = Manrope({ subsets: ["latin"], variable: "--font-manrope", display: "swap" });
const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.IRIS_SITE_URL ?? "https://iris-web-mqgj.onrender.com"),
  openGraph: { title: "IRIS, Vision Care Without Barriers", description: "A first step toward accessible preliminary vision screening, designed for a single device.", type: "website" },
  title: "IRIS, Vision Care Without Barriers",
  description:
    "A first step toward accessible preliminary vision screening, designed for a single device.",
};

export const viewport: Viewport = {
  themeColor: "#f8fafc",
  colorScheme: "light dark",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${inter.variable} ${manrope.variable} ${anton.variable}`}>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem disableTransitionOnChange>
          <PwaRuntime />
          {children}
        </ThemeProvider>
      </body>
    </html>
  );
}
