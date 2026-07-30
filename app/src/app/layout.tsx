import type { Metadata } from "next";
import { Inter, Urbanist } from "next/font/google";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
  weight: ["300", "600", "700"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "LifePiece — what is each hour of this workday working for?",
  description:
    "LifePiece translates balances, obligations, purchases and debt into a worker's own working time.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${urbanist.variable} ${inter.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-[var(--brand-page)] text-[var(--brand-body)]">
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
