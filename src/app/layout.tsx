
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Toaster } from "sonner";
import { sq } from "@/lib/i18n/sq";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${sq.appName} · ${sq.tagline}`,
    template: `%s · ${sq.appName}`,
  },
  description: sq.tagline,
  applicationName: sq.appName,
  icons: { icon: "/logo-ekipix-favicon.svg", apple: "/icon.png" },
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <html lang="sq" className="h-full antialiased">
      <body className="min-h-full bg-background font-sans text-foreground">
        {children}
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
