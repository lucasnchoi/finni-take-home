import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AppBar } from "@/components/app-bar";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "./providers";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Patient Directory",
  description: "Enter and view patient information.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full font-sans antialiased`}>
      <body className="flex min-h-full flex-col">
        <Providers>
          <AppBar />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
        </Providers>
        <Toaster position="bottom-right" />
      </body>
    </html>
  );
}
