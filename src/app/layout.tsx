import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Watchr AI — Real-time security agent for IT admins",
  description:
    "Watchr AI watches real security events, explains risk in plain English, pauses only risky actions for an admin decision, and logs every step.",
  verification: {
    google: "pYcwL6SUCE9B3yv1FOkDAjjl61KjGXcQlgjjaslFkx8",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#050a08] font-sans text-[#e8f0ec] antialiased">
        {children}
      </body>
    </html>
  );
}
