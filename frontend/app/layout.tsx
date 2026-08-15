import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const metadata: Metadata = {
  title: "CineVote — Community Movie Night",
  description: "Vote for the next movie we watch together.",
  icons: {
    icon: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-background text-text font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
