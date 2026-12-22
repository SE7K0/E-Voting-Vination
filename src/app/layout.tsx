import type { Metadata } from "next";
import { Playfair_Display, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["500", "600", "700", "800"],
  variable: "--font-playfair",
  display: "swap",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
  display: "swap",
});

const jetbrains = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vination 5 — E-Voting Juara Favorit",
  description:
    "Platform e-voting resmi Vination 5 untuk memilih Juara Favorit kategori Fotografi dan News Presenter secara transparan.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${playfair.variable} ${jakarta.variable} ${jetbrains.variable} dark scroll-smooth`}
    >
      <body className="min-h-screen bg-[#0B0A09] font-sans text-[#F7F3EB] antialiased selection:bg-[#D4AF37]/30 selection:text-[#F7F3EB]">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
