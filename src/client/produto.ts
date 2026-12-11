// Página dedicada de produto (/produto/<id>-<slug>) com estoque real do PostgreSQL, SEO JSON-LD,
// compartilhamento de URL, favoritos, avaliações verificadas e itens relacionados.
(function () {
  "use strict";
  var C = (window as any).C10, $ = C.$, brl = C.brl, esc = C.esc;
  var CART_KEY = "c10cart", FAVS_KEY = "c10favs", MAX_QTD = 10;
  var MEDIDAS: Record<string, string> = { P: "52 × 72", M: "54 × 74", G: "56 × 76", GG: "58 × 78", "4": "36 × 46", "6": "38 × 50", "8": "41 × 54", "10": "44 × 58" };

  function lerId(): number {
    var m = location.pathname.match(/^\/produto\/(\d+)/);
    if (m) return Number(m[1]);
    return Number(new URLSearchParams(location.search).get("id") || 0);
  }
  function atualizarContador() {
    var cart = C.ler(CART_KEY, []);
    var n = (Array.isArray(cart) ? cart : []).reduce(function (s: number, c: any) { return s + (Number(c.q) || 0); }, 0);
    if ($("pdp-cnt")) $("pdp-cnt").textContent = String(n);
  }
  function estrelas(m: number) {
    var c = Math.round(m); return "★★★★★".slice(0, c) + "☆☆☆☆☆".slice(0, 5 - c);
  }
  function injetarJsonLd(x: any) {
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@type": "Product",
      name: x.n + " — " + x.k,
      image: x.img || undefined,
      brand: x.fabricante ? { "@type": "Brand", name: x.fabricante } : undefined,
      description: x.descricao || (C.dados.desc && C.dados.desc[x.k]) || "",
      offers: {
        "@type": "Offer",
        priceCurrency: "BRL",
        price: x.p.toFixed(2),
        availability: "https://schema.org/InStock",
        url: location.href,
      },
    });
    document.head.appendChild(s);
  }

  document.addEventListener("DOMContentLoaded", function () {
    C.rodape($("rodape"));
    atualizarContador();

    C.catalogo.then(function (dados: any) {
      var id = lerId();
      var x = C.produto(id);
      if (!x) {
        $("pdp-root").innerHTML = '<div class="cartao"><h1>Camisa não encontrada</h1><p class="muted">Este modelo pode ter sido removido do catálogo.</p><p><a class="btn pri" href="/" style="display:inline-block;width:auto;padding:12px 22px">Voltar ao catálogo</a></p></div>';
        return;
      }

      var slugUrl = C.urlProduto(x);
      if (location.pathname !== slugUrl) {
        try { history.replaceState(null, "", slugUrl); } catch (e) { /* ignora */ }
      }
      document.title = x.n + " (" + x.k + ") — " + dados.loja.nome;
      var metaDesc = document.querySelector('meta[name="description"]');
      if (metaDesc) metaDesc.setAttribute("content", x.n + " " + x.k + " por " + brl(x.p) + ". " + (x.descricao || dados.desc[x.k] || ""));
      injetarJsonLd(x);

      var zs: string[] = C.tamanhos(x);
      var pref = x.k === "Infantil" ? "6" : "M";
      var tamSel = C.tamDisponivel(x, pref) ? pref : (zs.filter(function (z) { return C.tamDisponivel(x, z); })[0] || pref);
      var favs: number[] = (C.ler(FAVS_KEY, []) || []).map(Number);

      function render() {
        var v = C.variante(x, tamSel);
        var disponivel = C.tamDisponivel(x, tamSel);
        var isFav = favs.indexOf(x.id) > -1;
        var origemTxt = x.origem === "estoque_proprio" ? "Pronta entrega (estoque próprio)" : "Sob encomenda (fornecedor homologado)";
        var estoqueTxt = v
          ? (v.disponivel ? (v.estoque !== null ? v.estoque + " un. disponíveis · SKU " + v.sku : "Disponível via fornecedor · SKU " + v.sku) : "Tamanho esgotado")
          : origemTxt;
        var pills = [x.cat, x.temporada ? "Temp. " + x.temporada : "", x.fabricante, x.versao ? "Versão " + x.versao : "", origemTxt].filter(Boolean);
        var precoHtml = (x.d ? '<s class="old">' + brl(x.p / (1 - x.d / 100)) + "</s> " : "") + brl(x.p);
        var rel = dados.products.filter(function (p: any) { return p.id !== x.id; }).map(function (p: any) {
          var s = (p.clube === x.clube ? 4 : 0) + (p.cat === x.cat ? 2 : 0) + (p.k === x.k ? 1 : 0);
          return { p: p, s: s };
        }).sort(function (a: any, b: any) { return b.s - a.s || a.p.id - b.p.id; }).slice(0, 4).map(function (o: any) { return o.p; });

        $("pdp-root").innerHTML =
          '<nav class="pdp-crumb" aria-label="Navegação"><a href="/">Início</a><span>/</span><span>' + esc(x.cat || "Catálogo") + "</span><span>/</span><strong>" + esc(x.n) + "</strong></nav>" +
          '<section class="pdp-grid">' +
            '<div class="pdp-stage" id="pdp-stage">' +
              (x.t || x.d ? '<span class="tags">' + (x.t ? '<span class="tag">' + esc(x.t) + "</span>" : "") + (x.d ? '<span class="tag off">−' + x.d + "%</span>" : "") + "</span>" : "") +
              C.jersey(x, "pdp") +
              (x.badge ? '<img class="pdp-badge" src="' + esc(x.badge) + '" alt="" aria-hidden="true">' : "") +
            "</div>" +
            '<div class="pdp-info">' +
              "<h1>" + esc(x.n) + "</h1>" +
              '<div class="kind" style="font-size:15px">' + esc(x.k) + "</div>" +
              '<div class="meta-pills">' + pills.map(function (t) { return '<span class="meta-pill">' + esc(t) + "</span>"; }).join("") + "</div>" +
              '<div class="pdp-price">' + precoHtml + '<span class="parc">ou ' + dados.loja.parcelas + "x de " + brl(x.p / dados.loja.parcelas) + " no Mercado Pago</span></div>" +
              "<p>" + esc(x.descricao || dados.desc[x.k] || "") + "</p>" +
              '<div class="pdp-stock ' + (disponivel ? "ok" : "off") + '">' + esc(estoqueTxt) + "</div>" +
              '<div class="sizes" role="group" aria-label="Escolha o tamanho">' +
                zs.map(function (z) {
                  var ok = C.tamDisponivel(x, z);
                  return '<button class="sz" type="button" data-pz="' + z + '" aria-pressed="' + (z === tamSel && ok) + '"' + (ok ? "" : ' disabled title="Esgotado"') + ">" + z + "</button>";
                }).join("") +
              "</div>" +
              '<div class="pdp-actions">' +
                '<button class="btn pri" type="button" id="pdp-add"' + (disponivel ? "" : " disabled") + ">" + (disponivel ? "Adicionar ao carrinho" : "Tamanho esgotado") + "</button>" +
                '<button class="btn sec" type="button" id="pdp-fav" aria-pressed="' + isFav + '">' + (isFav ? "♥ Nos favoritos" : "♡ Favoritar") + "</button>" +
                '<button class="btn sec" type="button" id="pdp-share">Copiar link</button>' +
              "</div>" +
              '<div class="msg ok" id="pdp-msg" aria-live="polite"></div>' +
              '<table><tr><th>Tamanho</th><th>Largura × altura (cm)</th></tr>' +
                zs.map(function (z) { return "<tr" + (z === tamSel ? ' class="on"' : "") + "><td>" + z + "</td><td>" + MEDIDAS[z] + "</td></tr>"; }).join("") +
              "</table>" +
            "</div>" +
          "</section>" +
          '<section class="pdp-extra">' +
            '<h2>Avaliações verificadas</h2><div id="pdp-avals" class="muted">Carregando avaliações…</div>' +
            '<h2 style="margin-top:40px">Você também pode gostar</h2>' +
            '<div class="grid" style="margin-top:16px">' + rel.map(function (p: any) {
              return '<article class="card"><a class="art" href="' + esc(C.urlProduto(p)) + '" style="display:grid;place-items:center;padding:24px;aspect-ratio:1/1.04;background:var(--tile);text-decoration:none">' + C.jersey(p, "pr") + '</a><div class="info"><div><h3><a class="card-title-link" href="' + esc(C.urlProduto(p)) + '">' + esc(p.n) + '</a></h3><div class="kind">' + esc(p.k) + '</div></div><div class="card-foot"><div class="price">' + brl(p.p) + '</div><a class="add" href="' + esc(C.urlProduto(p)) + '" style="text-decoration:none">Ver</a></div></div></article>';
            }).join("") + "</div>" +
          "</section>";

        C.api("/api/avaliacoes?produto=" + x.id).then(function (r: any) {
          var el = $("pdp-avals"); if (!el) return;
          if (!r.total) { el.textContent = "Ainda não há avaliações desta camisa. Quem comprou pode avaliar em “Rastrear pedido” após a entrega."; return; }
          el.className = "";
          el.innerHTML = '<p><span class="estrelas" aria-hidden="true">' + estrelas(r.media) + "</span> <b>" + String(r.media).replace(".", ",") + "</b> de 5 · " + r.total + (r.total === 1 ? " avaliação" : " avaliações") + "</p>" +
            r.itens.map(function (a: any) {
              return '<div class="aval"><span class="estrelas">' + estrelas(a.nota) + "</span> <b>" + esc(a.nome) + "</b> <small>" + new Date(a.em).toLocaleDateString("pt-BR") + "</small>" + (a.texto ? "<p>" + esc(a.texto) + "</p>" : "") + "</div>";
            }).join("");
        }).catch(function () { if ($("pdp-avals")) $("pdp-avals").textContent = ""; });
      }

      render();

      $("pdp-root").addEventListener("click", function (e) {
        var t = (e.target as HTMLElement | null)?.closest("button") as HTMLElement | null;
        if (!t) return;
        if (t.dataset.pz) { tamSel = t.dataset.pz; render(); return; }
        if (t.id === "pdp-add") {
          if (!C.tamDisponivel(x, tamSel)) return;
          var cart = C.ler(CART_KEY, []);
          if (!Array.isArray(cart)) cart = [];
          var item = cart.filter(function (c: any) { return c.id === x.id && c.z === tamSel; })[0];
          if (item) item.q = Math.min(MAX_QTD, item.q + 1); else cart.push({ id: x.id, z: tamSel, q: 1 });
          C.guardar(CART_KEY, cart);
          atualizarContador();
          $("pdp-msg").innerHTML = 'Adicionada ao carrinho (tam. ' + esc(tamSel) + '). <a class="text-link" href="/?carrinho=1">Abrir carrinho e finalizar →</a>';
          return;
        }
        if (t.id === "pdp-fav") {
          var i = favs.indexOf(x.id);
          if (i > -1) favs.splice(i, 1); else favs.push(x.id);
          C.guardar(FAVS_KEY, favs);
          render();
          return;
        }
        if (t.id === "pdp-share") {
          if (navigator.clipboard) navigator.clipboard.writeText(location.href).catch(function () {});
          $("pdp-msg").textContent = "Link copiado: " + location.href;
        }
      });
    });
  });
})();
