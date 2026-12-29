import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Noto_Sans_Arabic } from "next/font/google";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-plus-jakarta",
  display: "swap"
});

const notoSansArabic = Noto_Sans_Arabic({
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-arabic",
  display: "swap"
});

export const metadata: Metadata = {
  title: "SehatScribe PK — AI Clinical Safety & Prescription Scribe",
  description:
    "DevFest Pakistan 2026 Buildathon: Calm, high-trust multi-agent clinical intelligence, Urdu accessibility, and drug safety for Pakistani families."
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${plusJakartaSans.variable} ${notoSansArabic.variable}`}
      suppressHydrationWarning
    >
      <body className="antialiased selection:bg-teal-600 selection:text-white font-sans bg-[#F8FAFC] dark:bg-[#0B1120] text-[#0F172A] dark:text-[#F1F5F9] transition-colors duration-200">
        {children}
      </body>
    </html>
  );
}
