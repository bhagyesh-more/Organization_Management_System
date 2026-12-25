import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Organization Management System",
  description:
    "A configurable, multi-tenant platform for managing people, work, institutional knowledge, verified contributions, and leadership continuity.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
