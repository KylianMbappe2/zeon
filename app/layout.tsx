import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Embajada · Zeon",
  description: "La barrera neutral que te protege y negocia por ti, uses el agente que uses.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
