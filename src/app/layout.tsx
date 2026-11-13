import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";

export const metadata: Metadata = {
  title: "startshopping | Inventory & Daily Profit Management",
  description: "Internal Retail Inventory & Daily Profit/Loss Management System for startshopping",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#090b0e] text-slate-100 antialiased selection:bg-emerald-500/20 selection:text-emerald-400">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}

