import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import "./globals.css";

import PrivyProvider from "@/src/providers/privy-provider";

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cups.fun",
  description: "A thrilling cup throwing game on Movement Network. Bet, aim, and win!",
  icons: {
    icon: "/logo.png",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistMono.variable} antialiased`}>
        <PrivyProvider>
            {children}
          </PrivyProvider>
      </body>
    </html>
  );
}
