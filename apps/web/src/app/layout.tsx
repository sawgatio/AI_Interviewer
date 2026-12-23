import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI Backend Engineering Interviewer",
  description: "Realistic voice-based backend engineering technical interview platform",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="topbar">
          <Link href="/" className="topbar-brand">
            AI Backend Interviewer
          </Link>
          <nav className="topbar-nav" aria-label="Primary">
            <Link href="/">Dashboard</Link>
            <Link href="/configure">New Interview</Link>
          </nav>
        </header>
        <div className="container">{children}</div>
      </body>
    </html>
  );
}
