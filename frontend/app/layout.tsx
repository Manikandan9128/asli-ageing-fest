import type { Metadata, Viewport } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "ASLI Ageing Fest Chennai",
  description: "Your ASLI Ageing Fest Chennai badge, connections and event companion.",
  manifest: "/manifest.json",
  icons: { icon: "/asli-ageing-fest.png", apple: "/asli-ageing-fest.png" },
  appleWebApp: {
    capable: true,
    title: "ASLI Ageing Fest Chennai",
    statusBarStyle: "default",
  },
};
export const viewport: Viewport = {
  themeColor: "#153c38",
  width: "device-width",
  initialScale: 1,
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
