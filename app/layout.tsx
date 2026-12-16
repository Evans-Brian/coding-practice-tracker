import type { Metadata } from "next";
import "./globals.css";
import "./practice-theme.css";
import {QuestionBankProvider} from './question-bank';

export const metadata: Metadata = {
  title: "Coding Practice",
  description: "NeetCode 150 by topic and difficulty, with notes, repeat tracking, and daily practice points.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        {/* Keep the app's dark theme intact, including on streamed exercise pages. */}
        <meta name="darkreader-lock" content="true" />
      </head>
      <body className="antialiased"><QuestionBankProvider>{children}</QuestionBankProvider></body>
    </html>
  );
}
