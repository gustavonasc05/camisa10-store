import React from "react";
import Link from "next/link";

export function BrandLogo({ size = "sm" }: { size?: "sm" | "lg" }) {
  const isLg = size === "lg";
  const px = isLg ? 38 : 32;

  return (
    <Link className={`brand-logo ${isLg ? "brand-logo-lg" : ""}`} href="/" aria-label="Camisa 10 Store — Início">
      <span className="brand-emblem" aria-hidden="true">
        <svg width={px} height={px} viewBox="0 0 36 36" fill="none">
          {/* Escudo geométrico chanfrado com decote em V de camisa */}
          <path
            d="M5 6.5L13.5 4L18 7.5L22.5 4L31 6.5V20.5C31 26.8 24.8 30.8 18 33C11.2 30.8 5 26.8 5 20.5V6.5Z"
            fill="#141820"
            stroke="rgba(255,255,255,0.16)"
            strokeWidth="1.25"
          />
          {/* Faixa diagonal esportiva sutil */}
          <path d="M9 26.5L26.5 9.5L29 12L11.5 29L9 26.5Z" fill="#8CE62E" fillOpacity="0.14" />
          {/* Monograma geométrico "10" cortado em estilo camisa de jogo */}
          <path d="M11.2 14.5L13.8 12.6V23.4H11.5V15.5L10.3 16.3L11.2 14.5Z" fill="#F4F5F7" />
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M17.2 14.8C17.2 13.4 18.2 12.6 19.8 12.6H22.2C23.8 12.6 24.8 13.4 24.8 14.8V21.2C24.8 22.6 23.8 23.4 22.2 23.4H19.8C18.2 23.4 17.2 22.6 17.2 21.2V14.8ZM19.5 14.8V21.2H22.5V14.8H19.5Z"
            fill="#8CE62E"
          />
          {/* Detalhe de gola V em lima no topo */}
          <path d="M13.5 4L18 7.5L22.5 4" stroke="#8CE62E" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="brand-wordmark">
        <span className="brand-main">
          CAMISA<span className="brand-num">10</span>
        </span>
        {isLg && <span className="brand-sub">FUTEBOL · CURADORIA</span>}
      </span>
    </Link>
  );
}
