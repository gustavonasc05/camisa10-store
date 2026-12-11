// Código compartilhado por todas as páginas da loja (window.C10).
(function () {
  var C: Record<string, any> = ((window as any).C10 = {});
  C.$ = function (id: string): any { return document.getElementById(id); };
  C.brl = function (v) { return v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" }); };
  C.brlc = function (centavos) { return C.brl(centavos / 100); };
  C.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  };

  // localStorage pode falhar (janela privada, bloqueio de cookies): sempre dentro de try/catch.
  C.ler = function (chave, padrao) {
    try { var v = localStorage.getItem(chave); return v === null ? padrao : JSON.parse(v); } catch (e) { return padrao; }
  };
  C.guardar = function (chave, valor) {
    try { localStorage.setItem(chave, JSON.stringify(valor)); } catch (e) { /* ignora */ }
  };
  C.apagar = function (chave) { try { localStorage.removeItem(chave); } catch (e) { /* ignora */ } };

  // Chamada à API da loja. Lança Error com .status e mensagem em português vinda do servidor.
  C.api = function (caminho, corpo, opcoes) {
    opcoes = opcoes || {};
    var init: RequestInit = { method: corpo ? "POST" : "GET", headers: Object.assign({ Accept: "application/json" }, opcoes.headers || {}) };
    if (corpo) { (init.headers as Record<string, string>)["Content-Type"] = "application/json"; init.body = JSON.stringify(corpo); }
    return fetch(caminho, init).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (j) {
        if (!r.ok) { var e: any = new Error(j.erro || "Algo deu errado. Tente novamente."); e.status = r.status; throw e; }
        return j;
      });
    }, function () { throw new Error("Sem conexão. Verifique a internet e tente de novo."); });
  };

  // Carrega o catálogo em tempo real do PostgreSQL (/api/produtos), com fallback para /products.json.
  C.catalogo = fetch("/api/produtos", { headers: { Accept: "application/json" } })
    .then(function (r) { if (!r.ok) throw new Error("fallback"); return r.json(); })
    .catch(function () { return fetch("/products.json").then(function (r) { return r.json(); }); })
    .then(function (j) {
      C.dados = j; C.loja = j.loja; return j;
    });

  C.slug = function (x: any) {
    var base = String((x && (x.n + " " + x.k)) || "")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
      .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    return x.id + (base ? "-" + base : "");
  };
  C.urlProduto = function (x: any) { return "/produto/" + C.slug(x); };
  C.variante = function (x: any, tam: string) {
    if (!x || !Array.isArray(x.variantes)) return null;
    return x.variantes.filter(function (v: any) { return v.tamanho === String(tam); })[0] || null;
  };
  C.tamDisponivel = function (x: any, tam: string) {
    var v = C.variante(x, tam);
    return v ? Boolean(v.disponivel) : true;
  };

  C.produto = function (id) {
    return (C.dados && C.dados.products.filter(function (p) { return p.id === Number(id); })[0]) || null;
  };
  C.tamanhos = function (p) { return p.k === "Infantil" ? ["4", "6", "8", "10"] : ["P", "M", "G", "GG"]; };

  C.zap = function (texto) {
    return "https://wa.me/" + C.loja.whatsapp + (texto ? "?text=" + encodeURIComponent(texto) : "");
  };
  C.zapFormatado = function () {
    var n = String(C.loja.whatsapp).replace(/\D/g, "");
    return n.length === 13 ? "(" + n.slice(2, 4) + ") " + n.slice(4, 9) + "-" + n.slice(9) : n;
  };

  // Renderiza foto em alta definição (TheSportsDB) com fallback vetorial automático.
  C.jersey = function (x, u) {
    var L = x.k === "Manga longa", K = x.k === "Conjunto", i, o = "",
      d = L ? "M60 20 L20 52 L12 152 L36 156 L56 104 V182 H144 V104 L164 156 L188 152 L180 52 L140 20 C128 36 72 36 60 20Z"
            : "M60 20 L20 52 L36 88 L56 76 L56 182 H144 V76 L164 88 L180 52 L140 20 C128 36 72 36 60 20Z",
      kit = K ? '<path d="M64 128H100L98 170H60Z M100 128H136L140 170H102Z" fill="' + (x.c || "#f4f4f0") + '" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/><rect x="66" y="174" width="20" height="22" rx="4" fill="' + x.b + '"/><rect x="114" y="174" width="20" height="22" rx="4" fill="' + x.b + '"/>' : "",
      tf = K ? ' transform="translate(30,0) scale(.7)"' : "";
    if (x.s === "stripes") for (i = 0; i < 4; i++) o += '<rect x="' + (20 + i * 40) + '" y="0" width="20" height="200"/>';
    if (x.s === "hoops") for (i = 0; i < 4; i++) o += '<rect x="0" y="' + (52 + i * 34) + '" width="200" height="17"/>';
    if (x.s === "sash") o = '<polygon points="30,20 80,20 170,190 120,190"/>';
    if (x.s === "half") o = '<rect x="100" y="0" width="100" height="200"/>';
    if (x.s === "chest") o = '<rect x="0" y="70" width="200" height="24"/>';
    if (x.s === "pin") for (i = 0; i < 9; i++) o += '<rect x="' + (24 + i * 17) + '" y="0" width="4" height="200"/>';
    var svg = '<svg viewBox="0 0 200 200" role="img" aria-label="' + C.esc(x.n + " " + x.k) + '"' + (x.img ? ' style="display:none"' : "") + '><defs><clipPath id="c' + u + x.id + '"><path d="' + d + '"/></clipPath></defs>' +
      kit + '<g' + tf + '><path d="' + d + '" fill="' + x.a + '"/><g clip-path="url(#c' + u + x.id + ')" fill="' + x.b + '" opacity=".95">' + o + '</g>' +
      '<path d="M82 22 C90 40 110 40 118 22" fill="none" stroke="' + x.b + '" stroke-width="6"/>' +
      '<circle cx="124" cy="66" r="8" fill="' + x.b + '" stroke="' + x.a + '" stroke-width="2"/>' +
      '<path d="' + d + '" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="2"/></g></svg>';
    if (!x.img) return svg;
    var alt = C.esc(x.n + " — " + x.k + (x.temporada ? " " + x.temporada : ""));
    return '<img class="kit-img" src="' + C.esc(x.img) + '" alt="' + alt + '" loading="lazy" decoding="async" onerror="this.style.display=\'none\';if(this.nextElementSibling)this.nextElementSibling.style.display=\'block\'">' + svg;
  };

  // Rodapé editorial organizado em 4 colunas proporcionais.
  C.rodape = function (el) {
    C.catalogo.then(function () {
      var L = C.loja, empresa = [];
      if (L.razaoSocial) empresa.push(C.esc(L.razaoSocial) + (L.cnpj ? " · CNPJ " + C.esc(L.cnpj) : ""));
      if (L.enderecoEmpresa) empresa.push(C.esc(L.enderecoEmpresa));
      var ano = new Date().getFullYear();
      el.innerHTML =
        '<div class="footer-inner">' +
          '<div class="footer-brand">' +
            '<a class="logo" href="/"><span class="logo-mark" aria-hidden="true">10</span><span>CAMISA 10</span></a>' +
            "<p>Camisas de futebol selecionadas — clubes brasileiros, gigantes europeus, seleções e retrô com entrega em todo o Brasil.</p>" +
            '<div class="footer-pay"><span>Pix</span><span>Até ' + C.esc(L.parcelas || 6) + 'x</span><span>Boleto</span><span>Mercado Pago</span></div>' +
          "</div>" +
          '<div class="footer-col"><h3>Coleção</h3><ul>' +
            '<li><a href="/#catalogo" data-footer-cat="Clubes brasileiros">Clubes brasileiros</a></li>' +
            '<li><a href="/#catalogo" data-footer-cat="Clubes internacionais">Internacionais</a></li>' +
            '<li><a href="/#catalogo" data-footer-cat="Seleções">Seleções</a></li>' +
            '<li><a href="/#catalogo" data-footer-cat="Retrô">Linha Retrô</a></li>' +
          "</ul></div>" +
          '<div class="footer-col"><h3>Atendimento</h3><ul>' +
            '<li><a href="/rastreio.html">Rastrear pedido</a></li>' +
            '<li><a href="/trocas.html">Trocas e devoluções</a></li>' +
            '<li><a href="/#faq">Dúvidas frequentes</a></li>' +
            '<li><a href="' + C.esc(C.zap("Olá! Preciso de atendimento.")) + '" target="_blank" rel="noopener">WhatsApp ' + C.esc(C.zapFormatado()) + "</a></li>" +
          "</ul></div>" +
          '<div class="footer-col"><h3>Institucional</h3><ul>' +
            '<li><a href="/termos.html">Termos de uso</a></li>' +
            '<li><a href="/privacidade.html">Política de Privacidade</a></li>' +
            (L.emailContato ? '<li><a href="mailto:' + C.esc(L.emailContato) + '">' + C.esc(L.emailContato) + "</a></li>" : '<li><span class="footer-meta">Checkout seguro via Mercado Pago</span></li>') +
          "</ul></div>" +
        "</div>" +
        '<div class="footer-bottom">' +
          "<span>© " + ano + " " + C.esc(L.nome) + "</span>" +
          "<span>" + (empresa.length ? empresa.join(" · ") : "Envio para todo o Brasil · Troca em até " + C.esc(L.trocaDias || 7) + " dias") + "</span>" +
        "</div>";
    });
  };

  // Métricas (Google Analytics 4 / Meta Pixel): só carregam se os IDs estiverem preenchidos
  // em products.json E o visitante aceitar o aviso de cookies (LGPD).
  function carregarMetricas(a) {
    if (a.ga4 && /^G-[A-Z0-9]{4,}$/.test(a.ga4)) {
      var s = document.createElement("script");
      s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + a.ga4;
      document.head.appendChild(s);
      var w = window as any;
      w.dataLayer = w.dataLayer || [];
      w.gtag = function () { w.dataLayer.push(arguments); };
      w.gtag("js", new Date()); w.gtag("config", a.ga4);
    }
    if (a.metaPixel && /^\d{8,20}$/.test(a.metaPixel)) {
      var w2 = window as any;
      if (!w2.fbq) {
        var n: any = (w2.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); });
        if (!w2._fbq) w2._fbq = n;
        n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
        var t = document.createElement("script"); t.async = true; t.src = "https://connect.facebook.net/en_US/fbevents.js";
        var s = document.getElementsByTagName("script")[0]; s.parentNode!.insertBefore(t, s);
      }
      w2.fbq("init", a.metaPixel); w2.fbq("track", "PageView");
    }
  }
  C.evento = function (nome: string, dados?: any) {
    try {
      var w = window as any;
      if (w.gtag) w.gtag("event", nome, dados || {});
      if (w.fbq) {
        var mapa: Record<string, string> = { add_to_cart: "AddToCart", begin_checkout: "InitiateCheckout" };
        if (mapa[nome]) w.fbq("track", mapa[nome], dados && dados.value ? { value: dados.value, currency: "BRL" } : {});
      }
    } catch (e) { /* ignora */ }
  };
  C.catalogo.then(function (j) {
    var a = (j.loja && j.loja.analytics) || {};
    if (!a.ga4 && !a.metaPixel) return;
    var escolha = C.ler("c10cookies", null);
    if (escolha === "sim") return carregarMetricas(a);
    if (escolha === "nao") return;
    var b = document.createElement("div");
    b.className = "cookies"; b.setAttribute("role", "region"); b.setAttribute("aria-label", "Aviso de cookies");
    b.innerHTML = '<p>Usamos cookies de métricas para entender como o site é usado e melhorar a loja. Veja a <a href="/privacidade.html">Política de Privacidade</a>.</p><div><button type="button" data-c="nao">Recusar</button><button type="button" data-c="sim" class="ok">Aceitar</button></div>';
    b.addEventListener("click", function (e) {
      var v = (e.target as HTMLElement | null)?.getAttribute?.("data-c");
      if (!v) return;
      C.guardar("c10cookies", v); b.remove();
      if (v === "sim") carregarMetricas(a);
    });
    document.body.appendChild(b);
  });
})();
