"use client";

import React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "../context/StoreContext";
import { zapFormatado, zapUrl } from "../lib/format";

export function Footer() {
  const { catalog, setCatFilter, setOnlyFavs } = useStore();
  const L = catalog.loja;
  const pathname = usePathname();
  const router = useRouter();

  const irCat = (cat: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    setOnlyFavs(false);
    setCatFilter(cat);
    if (pathname !== "/") router.push("/#catalogo");
    else document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
  };

  const empresa: string[] = [];
  if (L.razaoSocial) empresa.push(L.razaoSocial + (L.cnpj ? ` · CNPJ ${L.cnpj}` : ""));
  if (L.enderecoEmpresa) empresa.push(L.enderecoEmpresa);

  return (
    <footer className="site-footer" id="rodape">
      <div className="footer-inner">
        <div className="footer-brand">
          <Link className="logo" href="/">
            <span className="logo-mark" aria-hidden="true">10</span>
            <span>CAMISA 10</span>
          </Link>
          <p>
            Camisas de futebol selecionadas — clubes brasileiros, gigantes europeus, seleções e retrô com entrega em todo o Brasil.
          </p>
          <div className="footer-pay">
            <span>Pix</span>
            <span>Até {L.parcelas || 6}x</span>
            <span>Boleto</span>
            <span>Mercado Pago</span>
          </div>
        </div>

        <div className="footer-col">
          <h3>Coleção</h3>
          <ul>
            <li><a href="/#catalogo" onClick={irCat("Clubes brasileiros")}>Clubes brasileiros</a></li>
            <li><a href="/#catalogo" onClick={irCat("Clubes internacionais")}>Internacionais</a></li>
            <li><a href="/#catalogo" onClick={irCat("Seleções")}>Seleções</a></li>
            <li><a href="/#catalogo" onClick={irCat("Retrô")}>Linha Retrô</a></li>
          </ul>
        </div>

        <div className="footer-col">
          <h3>Atendimento</h3>
          <ul>
            <li><Link href="/rastreio">Rastrear pedido</Link></li>
            <li><Link href="/trocas">Trocas e devoluções</Link></li>
            <li><Link href="/#faq">Dúvidas frequentes</Link></li>
            <li>
              <a href={zapUrl(L.whatsapp, "Olá! Preciso de atendimento.")} target="_blank" rel="noopener noreferrer">
                WhatsApp {zapFormatado(L.whatsapp)}
              </a>
            </li>
          </ul>
        </div>

        <div className="footer-col">
          <h3>Institucional</h3>
          <ul>
            <li><Link href="/termos">Termos de uso</Link></li>
            <li><Link href="/privacidade">Política de Privacidade</Link></li>
            {L.emailContato ? (
              <li><a href={`mailto:${L.emailContato}`}>{L.emailContato}</a></li>
            ) : (
              <li><span className="footer-meta">Checkout seguro via Mercado Pago</span></li>
            )}
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <span>© {new Date().getFullYear()} {L.nome}</span>
        <span>{empresa.length ? empresa.join(" · ") : `Envio para todo o Brasil · Troca em até ${L.trocaDias || 7} dias`}</span>
      </div>
    </footer>
  );
}
