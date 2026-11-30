import type { Metadata } from "next";
import { Noto_Sans, Noto_Serif } from "next/font/google";
import { Providers } from "@/components/Providers";
import "./globals.css";

const sans = Noto_Sans({
  subsets: ["latin", "devanagari"],
  weight: ["400", "600", "700"],
  variable: "--font-sans",
});

const serif = Noto_Serif({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-serif",
});

export const metadata: Metadata = {
  title: "Farmer market",
  description: "Reference prices and what buyers need, in the language of your state.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${serif.variable}`}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
