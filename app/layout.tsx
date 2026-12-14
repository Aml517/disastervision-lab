import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/layout/app-shell";
import { PRODUCT_IDENTITY } from "@/lib/constants";

export const metadata: Metadata = {
  title: `${PRODUCT_IDENTITY.name} — ${PRODUCT_IDENTITY.tagline}`,
  description: PRODUCT_IDENTITY.purpose,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
