"use client";

import React, { useState } from "react";
import type { ProductDTO } from "../lib/format";

export function JerseyImage({ product, uid }: { product: ProductDTO; uid: string }) {
  const [imgFailed, setImgFailed] = useState(false);

  if (product.img && !imgFailed) {
    return (
      <img
        className="kit-img"
        src={product.img}
        alt={`${product.n} — ${product.k}${product.temporada ? " " + product.temporada : ""}`}
        loading="lazy"
        decoding="async"
        onError={() => setImgFailed(true)}
      />
    );
  }

  const isLong = product.k === "Manga longa";
  const isKit = product.k === "Conjunto";
  const d = isLong
    ? "M60 20 L20 52 L12 152 L36 156 L56 104 V182 H144 V104 L164 156 L188 152 L180 52 L140 20 C128 36 72 36 60 20Z"
    : "M60 20 L20 52 L36 88 L56 76 L56 182 H144 V76 L164 88 L180 52 L140 20 C128 36 72 36 60 20Z";
  const a = product.a || "#1f2937";
  const b = product.b || "#8ce62e";

  return (
    <svg viewBox="0 0 200 200" role="img" aria-label={`${product.n} ${product.k}`}>
      <defs>
        <clipPath id={`c-${uid}-${product.id}`}>
          <path d={d} />
        </clipPath>
      </defs>
      {isKit && (
        <>
          <path d="M64 128H100L98 170H60Z M100 128H136L140 170H102Z" fill={product.c || "#f4f4f0"} stroke="rgba(0,0,0,.25)" strokeWidth="1.5" />
          <rect x="66" y="174" width="20" height="22" rx="4" fill={b} />
          <rect x="114" y="174" width="20" height="22" rx="4" fill={b} />
        </>
      )}
      <g transform={isKit ? "translate(30,0) scale(.7)" : undefined}>
        <path d={d} fill={a} />
        <g clipPath={`url(#c-${uid}-${product.id})`} fill={b} opacity=".95">
          {product.s === "stripes" && [0, 1, 2, 3].map((i) => <rect key={i} x={20 + i * 40} y={0} width={20} height={200} />)}
          {product.s === "hoops" && [0, 1, 2, 3].map((i) => <rect key={i} x={0} y={52 + i * 34} width={200} height={17} />)}
          {product.s === "sash" && <polygon points="30,20 80,20 170,190 120,190" />}
          {product.s === "half" && <rect x={100} y={0} width={100} height={200} />}
          {product.s === "chest" && <rect x={0} y={70} width={200} height={24} />}
          {product.s === "pin" && [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => <rect key={i} x={24 + i * 17} y={0} width={4} height={200} />)}
        </g>
        <path d="M82 22 C90 40 110 40 118 22" fill="none" stroke={b} strokeWidth="6" />
        <circle cx="124" cy="66" r="8" fill={b} stroke={a} strokeWidth="2" />
        <path d={d} fill="none" stroke="rgba(0,0,0,.25)" strokeWidth="2" />
      </g>
    </svg>
  );
}
