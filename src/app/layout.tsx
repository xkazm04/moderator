import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Moderator - AI-Powered Conversation Facilitation",
  description: "An AI moderator for balanced, fact-checked discussions",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-50 antialiased">
        {children}
      </body>
    </html>
  );
}
