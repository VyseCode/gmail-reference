import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Mailbox — reference mail client",
  description: "Independent reference implementation inspired by Gmail. All mail is simulated locally.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
