import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MatchPlay: find your game",
  description: "Skill-based matchmaking and court booking for any sport in Karachi.",
};
export const viewport: Viewport = { themeColor: "#1b55b8", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
