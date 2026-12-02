import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Fikumiku – kolorowanki, które rysuje Twoje dziecko",
  description: "Dziecko mówi, co chce pokolorować, a Fiku rysuje to w chwilę. Gotowe do druku w 300 DPI.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pl">
      <body className="font-sans antialiased min-h-dvh">{children}</body>
    </html>
  );
}
