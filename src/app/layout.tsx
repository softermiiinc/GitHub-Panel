import type { Metadata } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import Script from "next/script";
import { Providers } from "@/components/Providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "GitPanel",
  description: "GitHub Organization Management Panel",
  icons: {
    icon: "/icon.svg",
  },
  openGraph: {
    title: "GitPanel",
    description: "Self-hosted GitHub organization management panel",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <Script id="theme-init" strategy="beforeInteractive">{`
          try { if (localStorage.getItem('theme') === 'dark' || (!localStorage.getItem('theme') && window.matchMedia('(prefers-color-scheme: dark)').matches)) { document.documentElement.classList.add('dark') } } catch(e) {}
        `}</Script>
      </head>
      <body className="bg-warm-50 dark:bg-sapphire-950 text-sapphire-800 dark:text-warm-100 antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
