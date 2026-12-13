import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "C&C 2027 Content Radar",
  description: "What to plan, release, revive and watch for C&C member content in 2027.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
