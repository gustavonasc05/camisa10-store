"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useStore } from "../context/StoreContext";
import { zapUrl } from "../lib/format";

const NAV_ITEMS = [
  { label: "Camisas", value: "Todas" },
  { label: "Clubes BR", value: "Clubes brasileiros" },
  { label: "Internacionais", value: "Clubes internacionais" },
  { label: "Seleções", value: "Seleções" },
  { label: "Retrô", value: "Retrô" },
];

export function Navbar() {
  const {
    catalog,
    status,
    cartCount,
    setCartOpen,
    favs,
    onlyFavs,
    setOnlyFavs,
    catFilter,
    setCatFilter,
    user,
    logout,
    setChatOpen,
  } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("click", onDocClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onDocClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  const irParaCatalogo = (cat: string) => {
    setOnlyFavs(false);
    setCatFilter(cat);
    if (pathname !== "/") {
      router.push("/#catalogo");
    } else {
      document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const abrirBusca = () => {
    if (pathname !== "/") {
      router.push("/#catalogo");
      return;
    }
    document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    setTimeout(() => document.getElementById("q")?.focus(), 280);
  };

  const toggleFavoritos = () => {
    const next = !onlyFavs;
    setOnlyFavs(next);
    if (pathname !== "/") {
      router.push("/#catalogo");
    } else {
      document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const primeiroNome = user?.nome ? user.nome.trim().split(/\s+/)[0] : "";

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link className="logo" href="/">
          <span className="logo-mark" aria-hidden="true">10</span>
          <span>CAMISA 10</span>
        </Link>

        <nav className="main-nav" aria-label="Categorias principais">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.value}
              className="nav-link"
              type="button"
              aria-current={pathname === "/" && !onlyFavs && catFilter === item.value ? "true" : "false"}
              onClick={() => irParaCatalogo(item.value)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="header-actions">
          <button className="icon-btn" type="button" aria-label="Buscar camisas" onClick={abrirBusca}>
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          </button>

          <div className={`account-wrap${menuOpen ? " open" : ""}`} ref={wrapRef}>
            <button
              className="account-btn"
              type="button"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <circle cx="12" cy="9.5" r="3" />
                <path d="M6.8 18.6a6.5 6.5 0 0 1 10.4 0" />
              </svg>
              <span className="account-copy">
                <small>{primeiroNome ? `Olá, ${primeiroNome}` : "Entre ou cadastre-se"}</small>
                <strong>Acompanhe seu pedido</strong>
              </span>
            </button>

            {menuOpen && (
              <div className="account-menu" role="menu">
                <Link className="am-item" href="/conta" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" />
                    <circle cx="12" cy="9.5" r="3" />
                    <path d="M6.8 18.6a6.5 6.5 0 0 1 10.4 0" />
                  </svg>
                  <span>{primeiroNome ? `Conta: ${primeiroNome}` : "Entre ou cadastre-se"}</span>
                </Link>

                <Link className="am-item" href="/rastreio" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
                    <path d="m3.3 7 8.7 5 8.7-5" />
                    <path d="M12 22V12" />
                  </svg>
                  <span>Acompanhe seu pedido</span>
                </Link>

                <div className="am-sep" role="separator" />

                <button
                  className="am-item"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    if (status.assistente) setChatOpen(true);
                    else window.open(zapUrl(catalog.loja.whatsapp, "Olá! Preciso de atendimento."), "_blank", "noopener");
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>Atendimento</span>
                </button>

                <Link className="am-item" href="/conta?tab=perfil" role="menuitem" onClick={() => setMenuOpen(false)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <circle cx="12" cy="12" r="3" />
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
                  </svg>
                  <span>Meu cadastro</span>
                </Link>

                <button
                  className="am-item"
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setOnlyFavs(true);
                    if (pathname !== "/") router.push("/#catalogo");
                    else document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
                  </svg>
                  <span>Meus favoritos</span>
                  {favs.length > 0 && <span className="am-count">{favs.length}</span>}
                </button>

                {user && (
                  <button
                    className="am-item am-logout"
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      logout();
                    }}
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
                      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                      <polyline points="16 17 21 12 16 7" />
                      <line x1="21" x2="9" y1="12" y2="12" />
                    </svg>
                    <span>Sair da conta</span>
                  </button>
                )}
              </div>
            )}
          </div>

          <button
            className="icon-btn fav-nav-btn"
            type="button"
            aria-label="Meus favoritos"
            aria-pressed={onlyFavs}
            title="Meus favoritos"
            onClick={toggleFavoritos}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
            </svg>
            {favs.length > 0 && <span className="fav-dot">{favs.length}</span>}
          </button>

          <button className="cartbtn" type="button" aria-label="Abrir carrinho" onClick={() => setCartOpen(true)}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6h15l-1.5 9h-12z" />
              <circle cx="9" cy="20" r="1.5" />
              <circle cx="18" cy="20" r="1.5" />
              <path d="M6 6 5 3H2" />
            </svg>
            <span className="cart-badge">{cartCount}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
