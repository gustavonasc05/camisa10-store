import type { Metadata } from "next";
import { Archivo, DM_Sans } from "next/font/google";
import "./globals.css";
import { getCatalogServer } from "../lib/catalog-server";
import { StoreProvider } from "../context/StoreContext";
import { Navbar } from "../components/Navbar";
import { Footer } from "../components/Footer";
import { CartDrawer } from "../components/CartDrawer";
import { SupportDock } from "../components/SupportDock";

const archivo = Archivo({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-archivo",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Camisa 10 Store — Camisas de futebol",
  description:
    "Camisas de clubes brasileiros, internacionais, seleções e retrô com fotos em alta definição. Pague com Pix, cartão em até 6x ou boleto pelo Mercado Pago.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const initialCatalog = await getCatalogServer();

  return (
    <html lang="pt-BR" className={`${archivo.variable} ${dmSans.variable}`} suppressHydrationWarning>
      <body suppressHydrationWarning>
        <StoreProvider initialCatalog={initialCatalog}>
          <Navbar />
          {children}
          <Footer />
          <CartDrawer />
          <SupportDock />
        </StoreProvider>
      </body>
    </html>
  );
}
