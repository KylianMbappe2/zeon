import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Neo · Zeon",
  description: "Tu agente compra; Neo frena las estafas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
