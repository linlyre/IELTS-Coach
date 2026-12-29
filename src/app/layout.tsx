import type { Metadata } from "next";
import Script from "next/script";
import { Analytics } from "@vercel/analytics/next";

import "./globals.css";

export const metadata: Metadata = {
  title: "雅思写作提分教练",
  description: "雅思写作私人教练，帮助你管理作文、反思提分并追踪长期成长。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cloudflareWebAnalyticsToken =
    process.env.NEXT_PUBLIC_CLOUDFLARE_WEB_ANALYTICS_TOKEN?.trim();

  return (
    <html lang="zh-CN">
      <body>
        {children}
        <Analytics />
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
