import type { Metadata } from "next";
import { Inter } from "next/font/google";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";

import "./globals.css";

const inter = Inter({
  display: "swap",
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "雅思写作提分教练",
  description: "雅思写作私人教练，帮助你管理作文、反思提分并追踪长期成长。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const isVercelProd = process.env.VERCEL === "1" && process.env.NODE_ENV === "production";
  const cloudflareWebAnalyticsToken = isVercelProd
    ? process.env.NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN?.trim()
    : "";

  return (
    <html className={inter.variable} lang="zh-CN">
      <body>
        {children}
        {isVercelProd ? <Analytics /> : null}
        {cloudflareWebAnalyticsToken ? (
          <Script
            data-cf-beacon={JSON.stringify({ token: cloudflareWebAnalyticsToken })}
            src="https://static.cloudflareinsights.com/beacon.min.js"
            strategy="afterInteractive"
            type="module"
          />
        ) : null}
      </body>
    </html>
  );
}
