import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-jakarta",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Monetra — Pencatatan Keuangan Pintar",
  description:
    "Web App pencatatan keuangan pribadi modern dengan Rekam Suara AI, Scan Struk, Hutang & Dana Darurat, Kalender Jatuh Tempo, Laporan PDF 1 Baris, dan AI Assistant.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
  themeColor: "#059669",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={jakarta.variable}>
      <body className="font-sans bg-[#F4F9F7] text-slate-900 antialiased selection:bg-emerald-200 selection:text-emerald-950">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
