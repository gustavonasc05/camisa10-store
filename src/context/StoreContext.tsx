"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  apiCall,
  tamDisponivel,
  tamanhosDe,
  type CartItem,
  type CatalogPayload,
  type CustomerProfile,
  type ProductDTO,
  type StoreStatus,
} from "../lib/format";

const CART_KEY = "c10cart";
const FAVS_KEY = "c10favs";
const CONTA_KEY = "c10conta";
const MAX_QTD = 10;

interface StoreContextValue {
  catalog: CatalogPayload;
  status: StoreStatus;
  cart: CartItem[];
  cartCount: number;
  cartOpen: boolean;
  setCartOpen: (v: boolean) => void;
  addToCart: (product: ProductDTO, size: string, openDrawer?: boolean) => void;
  updateQty: (idx: number, delta: number) => void;
  favs: number[];
  toggleFav: (id: number) => void;
  onlyFavs: boolean;
  setOnlyFavs: (v: boolean) => void;
  catFilter: string;
  setCatFilter: (c: string) => void;
  user: CustomerProfile | null;
  setUser: (u: CustomerProfile | null) => void;
  logout: () => Promise<void>;
  chatOpen: boolean;
  setChatOpen: (v: boolean) => void;
  getProduct: (id: number) => ProductDTO | null;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function lerLS<T>(chave: string, padrao: T): T {
  try {
    const v = localStorage.getItem(chave);
    return v === null ? padrao : JSON.parse(v);
  } catch {
    return padrao;
  }
}

function guardarLS(chave: string, valor: unknown) {
  try {
    localStorage.setItem(chave, JSON.stringify(valor));
  } catch { /* ignora */ }
}

export function StoreProvider({
  initialCatalog,
  children,
}: {
  initialCatalog: CatalogPayload;
  children: React.ReactNode;
}) {
  const [catalog, setCatalog] = useState<CatalogPayload>(initialCatalog);
  const [status, setStatus] = useState<StoreStatus>({ pagamento: false, frete: false, assistente: false, banco: false });
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [favs, setFavs] = useState<number[]>([]);
  const [onlyFavs, setOnlyFavs] = useState(false);
  const [catFilter, setCatFilter] = useState("Todas");
  const [user, setUserState] = useState<CustomerProfile | null>(null);
  const [chatOpen, setChatOpen] = useState(false);

  const productMap = useMemo(() => new Map(catalog.products.map((p) => [p.id, p])), [catalog.products]);
  const getProduct = (id: number) => productMap.get(Number(id)) || null;

  useEffect(() => {
    // Executa apenas uma vez na montagem (evita loop infinito ao atualizar o catálogo).
    const initialMap = new Map(initialCatalog.products.map((p) => [p.id, p]));
    const savedCart = lerLS<any[]>(CART_KEY, []);
    const validCart = (Array.isArray(savedCart) ? savedCart : [])
      .filter((c) => {
        const p = c && initialMap.get(Number(c.id));
        return p && tamanhosDe(p).includes(String(c.z)) && Number.isInteger(c.q) && c.q >= 1 && c.q <= MAX_QTD;
      })
      .map((c) => ({ id: Number(c.id), z: String(c.z), q: c.q }));
    setCart(validCart);

    const savedFavs = lerLS<any[]>(FAVS_KEY, []);
    setFavs((Array.isArray(savedFavs) ? savedFavs : []).map(Number).filter((id) => initialMap.has(id)));

    const savedUser = lerLS<CustomerProfile | null>(CONTA_KEY, null);
    if (savedUser && savedUser.nome) setUserState(savedUser);

    apiCall<StoreStatus>("/api/status").then(setStatus).catch(() => {});
    apiCall<CatalogPayload>("/api/produtos")
      .then((fresh) => {
        if (fresh?.products?.length) setCatalog(fresh);
      })
      .catch(() => {});
    apiCall<{ usuario: CustomerProfile | null }>("/api/auth")
      .then((r) => {
        if (r?.usuario) {
          setUserState(r.usuario);
          guardarLS(CONTA_KEY, r.usuario);
        }
      })
      .catch(() => {});

    if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("carrinho") === "1") {
      setCartOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    document.body.classList.toggle("open", cartOpen);
    return () => document.body.classList.remove("open");
  }, [cartOpen]);

  const setUser = (u: CustomerProfile | null) => {
    setUserState(u);
    if (u) guardarLS(CONTA_KEY, u);
    else {
      try { localStorage.removeItem(CONTA_KEY); } catch { /* ignora */ }
    }
  };

  const logout = async () => {
    setUser(null);
    await apiCall("/api/auth", { acao: "logout" }).catch(() => {});
  };

  const addToCart = (product: ProductDTO, size: string, openDrawer = true) => {
    if (!tamDisponivel(product, size)) return;
    setCart((prev) => {
      const next = prev.map((c) => ({ ...c }));
      const found = next.find((c) => c.id === product.id && c.z === size);
      if (found) found.q = Math.min(MAX_QTD, found.q + 1);
      else next.push({ id: product.id, z: size, q: 1 });
      guardarLS(CART_KEY, next);
      return next;
    });
    if (openDrawer) setCartOpen(true);
  };

  const updateQty = (idx: number, delta: number) => {
    setCart((prev) => {
      const next = prev.map((c) => ({ ...c }));
      const item = next[idx];
      if (!item) return prev;
      item.q = Math.min(MAX_QTD, item.q + delta);
      if (item.q < 1) next.splice(idx, 1);
      guardarLS(CART_KEY, next);
      return next;
    });
  };

  const toggleFav = (id: number) => {
    setFavs((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      guardarLS(FAVS_KEY, next);
      return next;
    });
  };

  const cartCount = useMemo(() => cart.reduce((s, c) => s + c.q, 0), [cart]);

  return (
    <StoreContext.Provider
      value={{
        catalog,
        status,
        cart,
        cartCount,
        cartOpen,
        setCartOpen,
        addToCart,
        updateQty,
        favs,
        toggleFav,
        onlyFavs,
        setOnlyFavs,
        catFilter,
        setCatFilter,
        user,
        setUser,
        logout,
        chatOpen,
        setChatOpen,
        getProduct,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore deve ser usado dentro de StoreProvider");
  return ctx;
}
