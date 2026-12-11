// Página principal da loja: catálogo, carrinho, frete, checkout, busca inteligente e assistente.
(function () {
  "use strict";
  var C = (window as any).C10, $ = C.$, brl = C.brl, esc = C.esc;

  var P: any[] = [], KINDS: string[] = [], CATS: string[] = [], DESC: Record<string, string> = {}, LOJA: Record<string, any> = {};
  var status = { pagamento: false, frete: false, assistente: false };
  var CART_KEY = "c10cart", FAVS_KEY = "c10favs", CONTA_KEY = "c10conta", MAX_QTD = 10;
  var sel = {}, cart = [], favs: number[] = [], conta: Record<string, string> | null = null;
  var filter = "Todos", catFilter = "Todas", onlyFavs = false, ia = null;
  var heroList = [], heroIdx = 0, heroTimer = null;
  var cot = null, cep = "", cupom = "", freteId = null, seq = 0, cotTimer = null, cotErro = null;
  var ultimoFoco = null;

  var MEDIDAS = { P: "52 × 72", M: "54 × 74", G: "56 × 76", GG: "58 × 78", "4": "36 × 46", "6": "38 × 50", "8": "41 × 54", "10": "44 × 58" };

  var dz = function (x) {
    var pref = x.k === "Infantil" ? "6" : "M";
    if (C.tamDisponivel(x, pref)) return pref;
    var disp = C.tamanhos(x).filter(function (z) { return C.tamDisponivel(x, z); });
    return disp[0] || pref;
  };
  var cents = function (x) { return Math.round(x.p * 100); };
  var norm = function (s) { return String(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase(); };
  var rec = function (id) { return C.produto(id); };

  /* ---------- Carrinho: armazenamento ---------- */
  function carregarCarrinho() {
    var salvo = C.ler(CART_KEY, []);
    cart = (Array.isArray(salvo) ? salvo : []).filter(function (c) {
      var p = c && rec(c.id);
      return p && C.tamanhos(p).indexOf(String(c.z)) > -1 && Number.isInteger(c.q) && c.q >= 1 && c.q <= MAX_QTD;
    }).map(function (c) { return { id: Number(c.id), z: String(c.z), q: c.q }; });
  }
  function salvarCarrinho() { C.guardar(CART_KEY, cart); }

  /* ---------- Conta & Favoritos ---------- */
  function carregarContaEFavs() {
    var f = C.ler(FAVS_KEY, []);
    favs = (Array.isArray(f) ? f : []).map(Number).filter(function (id) { return Boolean(rec(id)); });
    var c = C.ler(CONTA_KEY, null);
    conta = c && typeof c === "object" && c.nome ? c : null;
    aplicarCepConta();
    atualizarNavbarConta();
    atualizarBadgeFavs();
    C.api("/api/auth").then(function (r) {
      if (r && r.usuario) {
        conta = r.usuario;
        C.guardar(CONTA_KEY, conta);
        aplicarCepConta();
        atualizarNavbarConta();
      }
    }).catch(function () { /* modo offline/local */ });
  }
  function aplicarCepConta() {
    if (conta && conta.cep && !cep) {
      var dg = String(conta.cep).replace(/\D/g, "");
      if (dg.length === 8) { cep = dg; if ($("cep")) $("cep").value = dg.slice(0, 5) + "-" + dg.slice(5); }
    }
  }
  function atualizarNavbarConta() {
    var primeiro = conta && conta.nome ? String(conta.nome).trim().split(/\s+/)[0] : "";
    if ($("account-greet")) $("account-greet").textContent = primeiro ? "Olá, " + primeiro : "Entre ou cadastre-se";
    if ($("am-login-txt")) $("am-login-txt").textContent = primeiro ? "Conta: " + primeiro : "Entre ou cadastre-se";
    if ($("am-logout")) $("am-logout").hidden = !conta;
  }
  function atualizarBadgeFavs() {
    var n = favs.length;
    if ($("fav-cnt")) { $("fav-cnt").textContent = String(n); $("fav-cnt").hidden = !n; }
    if ($("am-fav-cnt")) { $("am-fav-cnt").textContent = String(n); $("am-fav-cnt").hidden = !n; }
    if ($("fav-btn")) $("fav-btn").setAttribute("aria-pressed", String(onlyFavs));
  }
  function toggleFav(id: number) {
    var i = favs.indexOf(id);
    if (i > -1) favs.splice(i, 1); else favs.push(id);
    C.guardar(FAVS_KEY, favs);
    atualizarBadgeFavs();
    renderGrid();
  }
  function setMenuConta(v: boolean) {
    var w = $("account-wrap"), m = $("account-menu"), b = $("account-btn");
    if (!w || !m || !b) return;
    w.classList.toggle("open", v);
    m.hidden = !v;
    b.setAttribute("aria-expanded", String(v));
  }
  function abrirConta(abaInicial?: string) {
    setMenuConta(false);
    var modo = conta ? "profile" : (abaInicial || "login");
    var c = conta || { nome: "", email: "", telefone: "", cep: "" };
    var abas = conta ? "" : '<div class="auth-tabs" role="tablist"><button type="button" class="auth-tab" data-auth-tab="login" aria-selected="' + (modo === "login") + '">Entrar</button><button type="button" class="auth-tab" data-auth-tab="register" aria-selected="' + (modo === "register") + '">Criar conta</button></div>';
    var campos = modo === "login"
      ? '<label class="c6">E-mail<input name="email" type="email" autocomplete="email" required maxlength="120" value="' + esc(c.email || "") + '"></label>' +
        '<label class="c6">Senha<input name="senha" type="password" autocomplete="current-password" required minlength="6" maxlength="100"></label>'
      : '<label class="c6">Nome completo<input name="nome" type="text" autocomplete="name" required maxlength="80" value="' + esc(c.nome || "") + '"></label>' +
        '<label class="c6">E-mail<input name="email" type="email" autocomplete="email" required maxlength="120"' + (conta ? " readonly" : "") + ' value="' + esc(c.email || "") + '"></label>' +
        (conta ? "" : '<label class="c6">Senha (mínimo 6 caracteres)<input name="senha" type="password" autocomplete="new-password" required minlength="6" maxlength="100"></label>') +
        '<label class="c3">Telefone com DDD<input name="telefone" type="tel" autocomplete="tel-national" maxlength="16" placeholder="(91) 98888-7777" value="' + esc(c.telefone || "") + '"></label>' +
        '<label class="c3">CEP padrão (opcional)<input name="cep" type="text" inputmode="numeric" maxlength="9" placeholder="00000-000" value="' + esc(c.cep || "") + '"></label>';
    var titulo = conta ? "Meu cadastro" : (modo === "login" ? "Entrar na conta" : "Criar conta");
    var btnTxt = conta ? "Salvar alterações" : (modo === "login" ? "Entrar" : "Criar conta");
    $("conta-modal").innerHTML = '<form class="fbox" id="cform" novalidate><button class="close" type="button" id="cclose" aria-label="Fechar">×</button><h2>' + titulo + "</h2>" + abas +
      '<div class="fgrid">' + campos + '</div><div class="msg erro" id="cmsg" role="alert"></div>' +
      '<button class="btn pri" type="submit" id="cenviar" style="margin-top:14px">' + btnTxt + "</button></form>";
    $("conta-modal").hidden = false;
    var f = $("cform"); (f.nome || f.email).focus();
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var b = $("cenviar"); $("cmsg").textContent = "";
      var payload: Record<string, string> = { acao: modo };
      if (f.nome) payload.nome = f.nome.value.trim();
      if (f.email) payload.email = f.email.value.trim();
      if (f.senha) payload.senha = f.senha.value;
      if (f.telefone) payload.telefone = f.telefone.value.trim();
      if (f.cep) payload.cep = f.cep.value.replace(/\D/g, "").slice(0, 8);
      b.disabled = true; b.textContent = "Aguarde…";
      C.api("/api/auth", payload).then(function (r) {
        conta = r.usuario;
        C.guardar(CONTA_KEY, conta);
        if (conta && conta.cep) {
          var dg = String(conta.cep).replace(/\D/g, "");
          if (dg.length === 8) { cep = dg; if ($("cep")) $("cep").value = dg.slice(0, 5) + "-" + dg.slice(5); pedirCotacao(); }
        }
        atualizarNavbarConta();
        fecharConta();
      }).catch(function (err) {
        $("cmsg").textContent = err.message;
        b.disabled = false; b.textContent = btnTxt;
      });
    });
  }
  function fecharConta() { $("conta-modal").hidden = true; $("conta-modal").innerHTML = ""; }
  function mostrarFavoritos(ativar: boolean) {
    onlyFavs = ativar;
    if (ativar) limparIA();
    atualizarBadgeFavs();
    var el = $("iaresumo");
    if (onlyFavs) {
      el.innerHTML = "<span>Meus favoritos (" + favs.length + ')</span><button class="mini" type="button" id="iaclear" style="padding:6px 12px">Ver todas</button>';
      el.hidden = false;
    } else if (!ia) {
      el.hidden = true;
    }
    renderGrid();
  }

  /* ---------- Vitrine ---------- */
  function badge(x) {
    var h = "";
    if (x.t) h += '<span class="tag">' + esc(x.t) + "</span>";
    if (x.d) h += '<span class="tag off">−' + x.d + "%</span>";
    return h ? '<span class="tags">' + h + "</span>" : "";
  }
  function pv(x) { return (x.d ? '<s class="old">' + brl(x.p / (1 - x.d / 100)) + "</s> " : "") + brl(x.p); }
  function parc(x) { return "ou " + LOJA.parcelas + "x de " + brl(x.p / LOJA.parcelas); }

  function renderCategories() {
    var cats = CATS.length ? CATS : ["Todas", "Clubes brasileiros", "Clubes internacionais", "Seleções", "Retrô"];
    $("cat-tabs").innerHTML = cats.map(function (c) {
      return '<button class="cat-tab" type="button" data-cat="' + esc(c) + '" aria-pressed="' + (c === catFilter) + '">' + esc(c) + "</button>";
    }).join("");
    document.querySelectorAll("[data-nav]").forEach(function (el) {
      el.setAttribute("aria-current", el.getAttribute("data-nav") === catFilter ? "true" : "false");
    });
  }

  function renderHero(idx) {
    if (!heroList.length) return;
    heroIdx = ((idx % heroList.length) + heroList.length) % heroList.length;
    var x = heroList[heroIdx];
    var wrap = $("hero-jersey"), cap = $("hero-caption"), slides = $("hero-slides");
    if (!wrap || !cap || !slides) return;
    wrap.classList.add("switching");
    setTimeout(function () {
      wrap.innerHTML = C.jersey(x, "h");
      wrap.setAttribute("data-v", x.id);
      cap.setAttribute("data-v", x.id);
      cap.innerHTML = "<small>" + esc((x.clube || x.n) + " · " + (x.temporada || "24/25")) + "</small><strong>" + brl(x.p) + "</strong>";
      wrap.classList.remove("switching");
    }, 180);
    slides.innerHTML = heroList.map(function (item, i) {
      return '<button class="slide-btn" type="button" data-slide="' + i + '" aria-pressed="' + (i === heroIdx) + '">0' + (i + 1) + "</button>";
    }).join("");
  }

  function renderFilters() {
    var selEl = $("model-filter");
    if (!selEl) return;
    selEl.innerHTML = KINDS.map(function (k) {
      var label = k === "Todos" ? "Todos os modelos" : k;
      return '<option value="' + esc(k) + '"' + (k === filter ? " selected" : "") + ">" + esc(label) + "</option>";
    }).join("");
  }

  function view() {
    var q = norm($("q").value || "").trim(), sv = $("sort").value, l;
    if (ia) {
      l = ia.ids.map(rec).filter(Boolean);
    } else if (onlyFavs) {
      l = favs.map(rec).filter(Boolean);
    } else {
      l = P.filter(function (x) {
        var okCat = catFilter === "Todas" || x.cat === catFilter || (catFilter === "Retrô" && x.k === "Retrô");
        var okKind = filter === "Todos" || x.k === filter;
        var hay = norm(x.n + " " + x.k + " " + (x.cat || "") + " " + (x.fabricante || "") + " " + (x.temporada || "") + " " + x.cor.join(" "));
        return okCat && okKind && hay.indexOf(q) > -1;
      });
    }
    if (sv === "a") l = l.slice().sort(function (a, b) { return a.p - b.p; });
    if (sv === "d") l = l.slice().sort(function (a, b) { return b.p - a.p; });
    if (sv === "n") l = l.slice().sort(function (a, b) { return a.n.localeCompare(b.n, "pt-BR"); });
    return l;
  }

  function renderGrid() {
    var list = view();
    $("found").textContent = list.length ? list.length + (list.length === 1 ? " camisa" : " camisas") : (onlyFavs ? "Você ainda não favoritou nenhuma camisa." : "Nenhuma camisa encontrada. Tente outra busca.");
    $("grid").innerHTML = list.map(function (x) {
      var s = sel[x.id] || dz(x);
      var zs = C.tamanhos(x);
      var temAlgum = zs.some(function (z) { return C.tamDisponivel(x, z); });
      var selDisp = C.tamDisponivel(x, s);
      var isFav = favs.indexOf(x.id) > -1;
      var meta = [x.k, x.temporada, x.fabricante].filter(Boolean).join(" · ");
      var wm = x.badge ? '<img class="club-wm" src="' + esc(x.badge) + '" alt="" loading="lazy" aria-hidden="true">' : "";
      var heart = '<button class="fav-card" type="button" data-fav="' + x.id + '" aria-pressed="' + isFav + '" aria-label="' + (isFav ? "Remover dos favoritos" : "Adicionar aos favoritos") + '"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg></button>';
      return '<article class="card">' + heart + '<button class="art" data-v="' + x.id + '" aria-label="Ver detalhes de ' + esc(x.n + " " + x.k) + '">' + badge(x) + C.jersey(x, "g") + wm + '</button><div class="info"><div><h3><a class="card-title-link" href="' + esc(C.urlProduto(x)) + '">' + esc(x.n) + '</a></h3><div class="kind">' + esc(meta) + "</div></div>" +
        '<div class="sizes" role="group" aria-label="Tamanho">' + zs.map(function (z) {
          var ok = C.tamDisponivel(x, z);
          return '<button class="sz" data-id="' + x.id + '" data-z="' + z + '" aria-pressed="' + (z === s && ok) + '"' + (ok ? "" : ' disabled title="Tamanho esgotado"') + ">" + z + "</button>";
        }).join("") + "</div>" +
        '<div class="card-foot"><div class="price">' + pv(x) + '<span class="parc">' + parc(x) + '</span></div><button class="add" data-add="' + x.id + '"' + (temAlgum && selDisp ? "" : " disabled") + ">" + (temAlgum ? "+ Carrinho" : "Esgotado") + "</button></div></div></article>";
    }).join("");
  }

  /* ---------- Carrinho: tela ---------- */
  function subtotalLocal() {
    return cart.reduce(function (s, c) { return s + cents(rec(c.id)) * c.q; }, 0);
  }
  function freteSel() { return cot && cot.fretes ? cot.fretes.filter(function (f) { return f.id === freteId; })[0] || null : null; }

  function renderCart() {
    var n = 0, h = "";
    cart.forEach(function (c, i) {
      var x = rec(c.id); n += c.q;
      h += '<div class="row"><div class="t">' + C.jersey(x, "c") + '</div><div class="m"><b>' + esc(x.n) + "</b>" + esc(x.k) + " · Tam. " + c.z + "<br>" + brl(x.p) + "</div>" +
        '<div class="qty"><button data-d="-1" data-i="' + i + '" aria-label="Diminuir">−</button><span>' + c.q + '</span><button data-d="1" data-i="' + i + '" aria-label="Aumentar">+</button></div></div>';
    });
    $("items").innerHTML = h || '<p class="empty">Seu carrinho está vazio. Escolha uma camisa e um tamanho.</p>';
    $("cnt").textContent = n;
    $("calc").hidden = !n;

    // Valores: se já houver cotação do servidor, ela manda; senão, o subtotal local.
    var sub = subtotalLocal(), desc = 0, cp = null, fs = freteSel(), base = sub;
    if (cot) { sub = cot.subtotal; desc = cot.desconto; cp = cot.cupom; base = cot.subtotalComDesconto; }
    var total = base + (fs ? fs.preco : 0);

    var linhas = '<div class="sub"><span>Subtotal</span><b>' + C.brlc(sub) + "</b></div>";
    if (desc) linhas += '<div class="sub"><span>Cupom ' + esc(cp ? cp.codigo : "") + '</span><b>−' + C.brlc(desc) + "</b></div>";
    if (fs) linhas += '<div class="sub"><span>Frete (' + esc(fs.nome) + ')</span><b>' + (fs.preco ? C.brlc(fs.preco) : "Grátis") + "</b></div>";
    else if (n && status.frete) linhas += '<div class="sub"><span>Frete</span><b>informe o CEP</b></div>';
    $("resumo").innerHTML = n ? linhas : "";
    $("total").textContent = C.brlc(total);

    // Barra de frete grátis
    var gratis = Math.round((LOJA.freteGratis || 0) * 100), sh = $("ship");
    if (gratis && n) {
      var falta = gratis - base;
      sh.innerHTML = falta > 0
        ? '<p class="shipmsg">Faltam <b>' + C.brlc(falta) + '</b> para o frete grátis</p><div class="prog"><i style="width:' + Math.min(100, base / gratis * 100) + '%"></i></div>'
        : '<p class="shipmsg">Você ganhou <b>frete grátis</b>!</p><div class="prog"><i style="width:100%"></i></div>';
    } else sh.innerHTML = "";

    // Frete: opções e mensagens
    var fretes = cot && cot.fretes ? cot.fretes : [];
    $("fretes").innerHTML = fretes.map(function (f) {
      return '<label class="fr"><input type="radio" name="frete" value="' + esc(f.id) + '"' + (f.id === freteId ? " checked" : "") + '><span>' + esc(f.nome) + "<small>" + (f.prazo ? "até " + f.prazo + " dias úteis" : "prazo a confirmar") + "</small></span><b>" + (f.preco ? C.brlc(f.preco) : "Grátis") + "</b></label>";
    }).join("");
    var msgCep = "", clsCep = "";
    if (cotErro) { msgCep = cotErro; clsCep = "erro"; }
    else if (cot && cot.freteErro === "indisponivel") { msgCep = "Cálculo de frete online indisponível agora. Finalize pelo WhatsApp para combinar o envio."; clsCep = "erro"; }
    else if (cot && cot.freteErro === "sem_opcoes") { msgCep = "Não encontramos opções de envio para esse CEP. Fale com a gente no WhatsApp."; clsCep = "erro"; }
    else if (cot && cot.freteErro) { msgCep = cot.freteErro; clsCep = "erro"; }
    $("cepmsg").textContent = msgCep; $("cepmsg").className = "msg " + clsCep;
    var msgCup = "", clsCup = "";
    if (cot && cot.cupomErro) { msgCup = cot.cupomErro; clsCup = "erro"; }
    else if (cot && cot.cupom) { msgCup = "Cupom " + cot.cupom.codigo + " aplicado: " + cot.cupom.descricao + "."; clsCup = "ok"; }
    $("cupommsg").textContent = msgCup; $("cupommsg").className = "msg " + clsCup;

    // Botões de finalizar
    var pagarOk = status.pagamento && status.frete;
    $("pagar").hidden = !pagarOk;
    $("pagar").disabled = !(pagarOk && n && cot && fs && !cot.cupomErro);
    var wa = $("wa");
    if (!n) { wa.setAttribute("aria-disabled", "true"); wa.href = "#"; return; }
    var msg = "Olá! Quero fazer um pedido:\n" + cart.map(function (c) {
      var x = rec(c.id); return "• " + c.q + "x " + x.n + " (" + x.k + "), tam. " + c.z + " — " + brl(x.p * c.q);
    }).join("\n") + (cot && cot.cupom ? "\nCupom: " + cot.cupom.codigo : "") + (cep.length === 8 ? "\nCEP: " + cep : "") + "\n\nTotal: " + C.brlc(total) + (fs ? " (com frete)" : " (sem frete)");
    wa.href = C.zap(msg); wa.removeAttribute("aria-disabled");
  }

  function pedirCotacao() {
    clearTimeout(cotTimer);
    var temCep = cep.length === 8;
    if (!cart.length || (!temCep && !cupom)) { seq++; cot = null; cotErro = null; if (!temCep) freteId = null; renderCart(); return; }
    var n = ++seq;
    cotTimer = setTimeout(function () {
      C.api("/api/cotacao", { itens: cart, cupom: cupom || undefined, cep: temCep ? cep : undefined }).then(function (r) {
        if (n !== seq) return;
        cot = r; cotErro = null;
        if (!r.fretes.some(function (f) { return f.id === freteId; })) freteId = r.fretes.length ? r.fretes[0].id : null;
        renderCart();
      }).catch(function (e) {
        if (n !== seq) return;
        cot = null; cotErro = e.message; renderCart();
      });
    }, 250);
  }

  function mudouCarrinho() { salvarCarrinho(); cot = null; renderCart(); pedirCotacao(); }

  function setOpen(v) {
    document.body.classList.toggle("open", v);
    var d = $("drawer"); d.setAttribute("aria-hidden", String(!v)); d.inert = !v;
    if (v) { ultimoFoco = document.activeElement; $("close").focus(); }
    else if (ultimoFoco && ultimoFoco.focus) { try { ultimoFoco.focus(); } catch (e) { /* ignora */ } }
  }

  /* ---------- Modal do produto ---------- */
  function relacionados(x) {
    return P.filter(function (p) { return p.id !== x.id; }).map(function (p) {
      var s = (p.n === x.n ? 4 : 0) + (p.k === x.k ? 2 : 0) + p.cor.filter(function (c) { return x.cor.indexOf(c) > -1; }).length - Math.abs(p.p - x.p) / 100;
      return { p: p, s: s };
    }).sort(function (a, b) { return b.s - a.s || a.p.id - b.p.id; }).slice(0, 4).map(function (o) { return o.p; });
  }
  function estrelas(m) {
    var c = Math.round(m); return "★★★★★".slice(0, c) + "☆☆☆☆☆".slice(0, 5 - c);
  }

  function openModal(id) {
    var x = rec(id); if (!x) return;
    var s = sel[id] || dz(x), zs = C.tamanhos(x);
    var rel = relacionados(x);
    var origemTxt = x.origem === "estoque_proprio" ? "Pronta entrega (estoque próprio)" : "Sob encomenda (fornecedor homologado)";
    var varSel = C.variante(x, s);
    var estoqueTxt = varSel
      ? (varSel.disponivel ? (varSel.estoque !== null ? varSel.estoque + " un. em estoque" : "Disponível no fornecedor") : "Tamanho esgotado")
      : "";
    var pills = [x.temporada ? "Temp. " + x.temporada : "", x.fabricante, x.versao ? "Versão " + x.versao : "", origemTxt, estoqueTxt].filter(Boolean).map(function (t) { return '<span class="meta-pill">' + esc(t) + "</span>"; }).join("");
    var podeComprar = C.tamDisponivel(x, s);
    $("modal").innerHTML = '<div class="mbox"><button class="close" id="mclose" aria-label="Fechar">×</button><div class="art">' + badge(x) + C.jersey(x, "m") + '</div><div class="mi"><h2>' + esc(x.n) + '</h2><div class="kind">' + esc(x.k) + ' · <a class="text-link" href="' + esc(C.urlProduto(x)) + '">Abrir página do produto →</a></div><div class="meta-pills">' + pills + '</div><div class="price">' + pv(x) + '</div><div class="kind">' + parc(x) + "</div>" +
      "<p>" + esc(x.descricao || DESC[x.k] || "") + '</p><div class="sizes" role="group" aria-label="Tamanho">' + zs.map(function (z) {
        var ok = C.tamDisponivel(x, z);
        return '<button class="sz" data-id="' + id + '" data-mz="' + z + '" aria-pressed="' + (z === s && ok) + '"' + (ok ? "" : ' disabled title="Tamanho esgotado"') + ">" + z + "</button>";
      }).join("") +
      '</div><table><tr><th>Tamanho</th><th>Largura × altura (cm)</th></tr>' + zs.map(function (z) { return "<tr" + (z === s ? ' class="on"' : "") + "><td>" + z + "</td><td>" + MEDIDAS[z] + "</td></tr>"; }).join("") + '</table><button class="add" data-add="' + id + '"' + (podeComprar ? "" : " disabled") + ">" + (podeComprar ? "Adicionar ao carrinho" : "Tamanho esgotado") + "</button></div>" +
      '<div class="extra"><h3 class="disp">Avaliações</h3><div id="avals" class="muted">Carregando…</div>' +
      '<h3 class="disp">Você também pode gostar</h3><div class="rel">' + rel.map(function (p) {
        return '<button type="button" data-v="' + p.id + '"><span class="art">' + C.jersey(p, "r") + "</span><b>" + esc(p.n) + "</b><small>" + esc(p.k) + "<br>" + brl(p.p) + "</small></button>";
      }).join("") + "</div></div></div>";
    ultimoFoco = ultimoFoco || document.activeElement;
    $("modal").hidden = false; $("modal").scrollTop = 0;
    $("mclose").focus();
    C.api("/api/avaliacoes?produto=" + id).then(function (r) {
      var el = $("avals"); if (!el || $("modal").hidden) return;
      if (!r.total) { el.textContent = "Ainda não há avaliações desta camisa. Quem comprou pode avaliar em “Rastrear pedido”, depois da entrega."; return; }
      el.className = "";
      el.innerHTML = '<p><span class="estrelas" aria-hidden="true">' + estrelas(r.media) + "</span> <b>" + String(r.media).replace(".", ",") + "</b> de 5 · " + r.total + (r.total === 1 ? " avaliação" : " avaliações") + "</p>" +
        r.itens.map(function (a) {
          return '<div class="aval"><span class="estrelas" aria-label="' + a.nota + ' de 5">' + estrelas(a.nota) + "</span> <b>" + esc(a.nome) + "</b> <small>" + new Date(a.em).toLocaleDateString("pt-BR") + "</small>" + (a.texto ? "<p>" + esc(a.texto) + "</p>" : "") + "</div>";
        }).join("");
    }).catch(function () { var el = $("avals"); if (el) el.textContent = ""; });
  }
  function closeModal() {
    if ($("modal").hidden) return;
    $("modal").hidden = true;
    if (ultimoFoco && ultimoFoco.focus && !document.body.classList.contains("open")) { try { ultimoFoco.focus(); } catch (e) { /* ignora */ } }
    ultimoFoco = null;
  }

  /* ---------- Checkout ---------- */
  function abrirPedido() {
    var fs = freteSel(); if (!fs || !cot) return;
    var base = cot.subtotalComDesconto, total = base + fs.preco;
    $("pedido-modal").innerHTML = '<form class="fbox" id="pform" novalidate><button class="close" type="button" id="pclose" aria-label="Fechar">×</button><h2 class="disp">Finalizar pedido</h2><p class="muted" style="margin:0">Informe seus dados para entrega. O pagamento é feito no ambiente seguro do Mercado Pago.</p>' +
      '<h3 class="disp">Seus dados</h3><div class="fgrid">' +
      '<label class="c6">Nome completo<input name="nome" type="text" autocomplete="name" required maxlength="80"></label>' +
      '<label class="c3">E-mail<input name="email" type="email" autocomplete="email" required maxlength="120"></label>' +
      '<label class="c3">Telefone com DDD<input name="telefone" type="tel" autocomplete="tel-national" inputmode="tel" required maxlength="16" placeholder="(91) 98888-7777"></label></div>' +
      '<h3 class="disp">Entrega</h3><div class="fgrid">' +
      '<label class="c2">CEP<input name="cep" type="text" value="' + esc(cep.slice(0, 5) + "-" + cep.slice(5)) + '" readonly aria-describedby="cepnota"></label>' +
      '<label class="c4">Rua<input name="rua" type="text" autocomplete="address-line1" required maxlength="120"></label>' +
      '<label class="c2">Número<input name="numero" type="text" autocomplete="off" required maxlength="12"></label>' +
      '<label class="c4">Complemento (opcional)<input name="complemento" type="text" autocomplete="address-line2" maxlength="60"></label>' +
      '<label class="c6">Bairro<input name="bairro" type="text" required maxlength="80"></label>' +
      '<label class="c4 cidade">Cidade<input name="cidade" type="text" autocomplete="address-level2" required maxlength="80"></label>' +
      '<label class="c2 uf">UF<input name="uf" type="text" autocomplete="address-level1" required maxlength="2" style="text-transform:uppercase"></label></div>' +
      '<p class="seguro" id="cepnota">Para mudar o CEP, feche esta janela e altere no carrinho (o frete depende dele).</p>' +
      '<div class="resumo-box">' + cot.itens.map(function (l) { return '<div class="sub"><span>' + l.q + "× " + esc(l.nome) + " (" + esc(l.modelo) + "), tam. " + esc(l.tam) + "</span><b>" + C.brlc(l.unit * l.q) + "</b></div>"; }).join("") +
      (cot.desconto ? '<div class="sub"><span>Cupom ' + esc(cot.cupom.codigo) + "</span><b>−" + C.brlc(cot.desconto) + "</b></div>" : "") +
      '<div class="sub"><span>Frete (' + esc(fs.nome) + ")</span><b>" + (fs.preco ? C.brlc(fs.preco) : "Grátis") + '</b></div><div class="t"><span>Total</span><span>' + C.brlc(total) + "</span></div></div>" +
      '<div class="msg erro" id="pmsg" role="alert"></div>' +
      '<button class="btn pri" type="submit" id="penviar" style="margin-top:12px">Ir para o pagamento</button>' +
      '<p class="seguro">Ao continuar, você concorda com os <a href="/termos.html" target="_blank" rel="noopener">Termos de uso</a> e a <a href="/privacidade.html" target="_blank" rel="noopener">Política de Privacidade</a>.</p></form>';
    $("pedido-modal").hidden = false;
    var f = $("pform");
    if (conta) {
      if (conta.nomeCompleto || conta.nome) f.nome.value = conta.nomeCompleto || [conta.nome, conta.sobrenome].filter(Boolean).join(" ");
      if (conta.email) f.email.value = conta.email;
      if (conta.telefone) f.telefone.value = conta.telefone;
    }
    f.nome.focus();
    // Preenche rua/bairro/cidade/UF pelo CEP (ViaCEP). Se falhar, a pessoa preenche à mão.
    fetch("https://viacep.com.br/ws/" + cep + "/json/").then(function (r) { return r.json(); }).then(function (d) {
      if (!d || d.erro) return;
      if (!f.rua.value) f.rua.value = d.logradouro || "";
      if (!f.bairro.value) f.bairro.value = d.bairro || "";
      if (!f.cidade.value) f.cidade.value = d.localidade || "";
      if (!f.uf.value) f.uf.value = d.uf || "";
    }).catch(function () { /* preenchimento manual */ });
    f.addEventListener("submit", enviarPedido);
  }
  function fecharPedido() { $("pedido-modal").hidden = true; $("pedido-modal").innerHTML = ""; }

  function enviarPedido(e) {
    e.preventDefault();
    var f = e.target, v = function (n) { return f[n].value.trim(); }, msg = $("pmsg");
    msg.textContent = "";
    var tel = v("telefone").replace(/\D/g, "");
    if (v("nome").length < 3 || v("nome").indexOf(" ") < 0) return erroCampo(f.nome, "Informe seu nome completo.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v("email"))) return erroCampo(f.email, "Informe um e-mail válido.");
    if (tel.length < 10 || tel.length > 11) return erroCampo(f.telefone, "Informe o telefone com DDD.");
    if (!v("rua") || !v("numero") || !v("bairro") || !v("cidade")) return erroCampo(f.rua, "Preencha o endereço completo.");
    if (!/^[A-Za-z]{2}$/.test(v("uf"))) return erroCampo(f.uf, "Informe a UF com 2 letras (ex.: PA).");
    var b = $("penviar"); b.disabled = true; b.textContent = "Criando seu pedido…";
    C.api("/api/pedido", {
      itens: cart, cupom: cupom || undefined, frete: freteId,
      cliente: { nome: v("nome"), email: v("email"), telefone: tel },
      endereco: { cep: cep, rua: v("rua"), numero: v("numero"), complemento: v("complemento"), bairro: v("bairro"), cidade: v("cidade"), uf: v("uf").toUpperCase() }
    }).then(function (r) {
      if (!/^https:\/\//.test(r.url || "")) throw new Error("Resposta inesperada do pagamento.");
      C.evento("begin_checkout", { value: r.total / 100, currency: "BRL" });
      b.textContent = "Abrindo o pagamento…";
      location.href = r.url;
    }).catch(function (err) {
      msg.textContent = err.message + (err.status && err.status >= 500 ? " Se preferir, finalize pelo WhatsApp." : "");
      b.disabled = false; b.textContent = "Ir para o pagamento";
    });
  }
  function erroCampo(campo, texto) { $("pmsg").textContent = texto; campo.focus(); }

  /* ---------- Busca inteligente ---------- */
  function limparIA() { ia = null; $("iaresumo").hidden = true; }
  function buscarIA() {
    var q = $("q").value.trim();
    if (q.length < 3) { $("found").textContent = "Descreva o que procura. Exemplo: camisa azul para presente até R$ 250."; $("q").focus(); return; }
    var b = $("ia"); b.disabled = true; b.textContent = "Buscando…";
    C.api("/api/busca", { q: q }).then(function (r) {
      ia = { ids: r.ids, q: q };
      var el = $("iaresumo");
      el.innerHTML = "<span>Busca inteligente: " + esc(r.resumo || "resultados para o seu pedido") + '</span><button class="mini" type="button" id="iaclear" style="padding:6px 12px">Ver todas</button>';
      el.hidden = false; renderGrid();
    }).catch(function (e) { $("found").textContent = e.message; })
      .then(function () { b.disabled = false; b.textContent = "Busca inteligente"; });
  }

  /* ---------- Assistente (chat) ---------- */
  var chatHist = [], chatOcupado = false, chatIniciado = false;
  function balao(papel, html) {
    var d = document.createElement("div"); d.className = "bolha " + (papel === "eu" ? "u" : "a"); d.innerHTML = html;
    $("chatlog").appendChild(d); $("chatlog").scrollTop = $("chatlog").scrollHeight; return d;
  }
  function formatarBot(t) {
    return esc(t).replace(/\*\*/g, "").replace(/^\s*[-*]\s+/gm, "• ").replace(/\n/g, "<br>").replace(/\{\{p:(\d+)\}\}/g, function (m, id) {
      var p = rec(id);
      return p ? '<button type="button" class="ver" data-v="' + p.id + '">Ver ' + esc(p.n) + " (" + esc(p.k) + ") — " + brl(p.p) + "</button>" : "";
    });
  }
  function abrirChat() {
    $("chat").hidden = false; $("chatbtn").hidden = true;
    if (!chatIniciado) {
      chatIniciado = true;
      balao("bot", "Oi! Sou o assistente virtual da loja (uma inteligência artificial). Posso ajudar com tamanhos, preços, frete, pagamento e trocas. Não envie dados pessoais ou de cartão por aqui. Para estoque e pedidos específicos, o WhatsApp é o canal certo.");
      var s = document.createElement("div"); s.className = "sugestoes"; s.id = "sugestoes";
      ["Qual tamanho escolher?", "Como funciona o frete?", "Como faço a troca?"].forEach(function (t) {
        var b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("data-sug", t); s.appendChild(b);
      });
      $("chatlog").appendChild(s);
    }
    $("chatin").focus();
  }
  function fecharChat() { $("chat").hidden = true; $("chatbtn").hidden = !status.assistente; $("chatbtn").focus(); }
  function enviarChat(texto) {
    texto = String(texto || "").trim().slice(0, 600);
    if (!texto || chatOcupado) return;
    var sg = $("sugestoes"); if (sg) sg.remove();
    chatOcupado = true; $("chatin").value = "";
    balao("eu", esc(texto)); chatHist.push({ role: "user", content: texto });
    var d = balao("bot digitando", "");
    C.api("/api/chat", { mensagens: chatHist.slice(-12) }).then(function (r) {
      d.className = "bolha a"; d.innerHTML = formatarBot(r.resposta);
      chatHist.push({ role: "assistant", content: r.resposta });
    }).catch(function (e) {
      d.className = "bolha a"; d.innerHTML = esc(e.message) + ' <a href="' + esc(C.zap("Olá! Vim pelo site e preciso de ajuda.")) + '" target="_blank" rel="noopener">Falar no WhatsApp</a>';
      chatHist.pop();
    }).then(function () { chatOcupado = false; $("chatlog").scrollTop = $("chatlog").scrollHeight; $("chatin").focus(); });
  }

  /* ---------- Eventos ---------- */
  document.addEventListener("click", function (e) {
    var alvo = e.target as HTMLElement | null;
    if ($("account-wrap") && !alvo?.closest("#account-wrap")) setMenuConta(false);
    var fcat = alvo?.closest("[data-footer-cat]") as HTMLElement | null;
    if (fcat) {
      e.preventDefault();
      onlyFavs = false; atualizarBadgeFavs();
      catFilter = fcat.getAttribute("data-footer-cat") || "Todas";
      limparIA(); renderCategories(); renderGrid();
      $("catalogo").scrollIntoView({ behavior: "smooth" });
      return;
    }
    var t = alvo?.closest("button, [data-v]") as HTMLElement | null; if (!t) return;
    var d = t.dataset;
    if (t.id === "account-btn") { setMenuConta($("account-menu").hidden); return; }
    if (t.id === "fav-btn") { mostrarFavoritos(!onlyFavs); $("catalogo").scrollIntoView({ behavior: "smooth" }); return; }
    if (t.id === "cclose") { fecharConta(); return; }
    if (d.fav) { toggleFav(+d.fav); return; }
    if (d.authTab) { abrirConta(d.authTab); return; }
    if (d.acc) {
      setMenuConta(false);
      if (d.acc === "login") location.href = "/conta.html";
      else if (d.acc === "profile") location.href = "/conta.html?tab=perfil";
      else if (d.acc === "favs") { mostrarFavoritos(true); $("catalogo").scrollIntoView({ behavior: "smooth" }); }
      else if (d.acc === "support") { if (status.assistente) abrirChat(); else window.open(C.zap("Olá! Preciso de atendimento."), "_blank", "noopener"); }
      else if (d.acc === "logout") {
        conta = null; C.apagar(CONTA_KEY); atualizarNavbarConta();
        C.api("/api/auth", { acao: "logout" }).catch(function () {});
      }
      return;
    }
    if (d.nav) { onlyFavs = false; atualizarBadgeFavs(); catFilter = d.nav; limparIA(); renderCategories(); renderGrid(); $("catalogo").scrollIntoView({ behavior: "smooth" }); }
    else if (d.cat) { onlyFavs = false; atualizarBadgeFavs(); catFilter = d.cat; limparIA(); renderCategories(); renderGrid(); }
    else if (d.slide !== undefined) { renderHero(+d.slide); clearInterval(heroTimer); }
    else if (d.k) { filter = d.k; limparIA(); renderFilters(); renderGrid(); }
    else if (t.id === "focus-search") { $("catalogo").scrollIntoView({ behavior: "smooth" }); setTimeout(function () { $("q").focus(); }, 300); }
    else if (d.z) { sel[d.id] = d.z; renderGrid(); var b = document.querySelector('.sz[data-id="' + d.id + '"][data-z="' + d.z + '"]') as HTMLElement | null; if (b) b.focus(); }
    else if (d.add) {
      var id = +d.add, x = rec(id), z = sel[id] || dz(x);
      if (!C.tamDisponivel(x, z)) return;
      var f = cart.filter(function (c) { return c.id === id && c.z === z; })[0];
      if (f) f.q = Math.min(MAX_QTD, f.q + 1); else cart.push({ id: id, z: z, q: 1 });
      C.evento("add_to_cart", { value: x.p, currency: "BRL" });
      mudouCarrinho(); closeModal(); setOpen(true);
    }
    else if (d.d) { var c = cart[+d.i]; if (!c) return; c.q = Math.min(MAX_QTD, c.q + +d.d); if (c.q < 1) cart.splice(+d.i, 1); mudouCarrinho(); }
    else if (d.v) { if (!$("modal").hidden) { /* navegando entre produtos */ } openModal(+d.v); }
    else if (d.mz) { sel[d.id] = d.mz; openModal(+d.id); renderGrid(); }
    else if (d.sug) enviarChat(d.sug);
    else if (t.id === "open") setOpen(true);
    else if (t.id === "mclose") closeModal();
    else if (t.id === "close") setOpen(false);
    else if (t.id === "pclose") fecharPedido();
    else if (t.id === "pagar") abrirPedido();
    else if (t.id === "ia") buscarIA();
    else if (t.id === "iaclear") { onlyFavs = false; atualizarBadgeFavs(); limparIA(); $("q").value = ""; renderGrid(); }
    else if (t.id === "chatbtn") abrirChat();
    else if (t.id === "chatx") fecharChat();
    else if (t.id === "cepok") {
      var dg = $("cep").value.replace(/\D/g, "");
      if (dg.length !== 8) { cotErro = "Digite um CEP com 8 números."; renderCart(); return; }
      cep = dg; freteId = null; cotErro = null; $("cep").value = dg.slice(0, 5) + "-" + dg.slice(5); pedirCotacao();
    }
    else if (t.id === "cupomok") { cupom = $("cupom").value.trim().toUpperCase(); $("cupom").value = cupom; cot = null; pedirCotacao(); }
  });
  $("fretes").addEventListener("change", function (e) { if (e.target && e.target.name === "frete") { freteId = e.target.value; renderCart(); } });
  $("cep").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("cepok").click(); } });
  $("cep").addEventListener("input", function () { var v = this.value.replace(/\D/g, "").slice(0, 8); this.value = v.length > 5 ? v.slice(0, 5) + "-" + v.slice(5) : v; });
  $("cupom").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); $("cupomok").click(); } });
  $("shade").addEventListener("click", function () { setOpen(false); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("account-menu").hidden) setMenuConta(false);
    else if (!$("conta-modal").hidden) fecharConta();
    else if (!$("pedido-modal").hidden) fecharPedido();
    else if (!$("modal").hidden) closeModal();
    else if (!$("chat").hidden) fecharChat();
    else setOpen(false);
  });
  $("q").addEventListener("input", function () { limparIA(); renderGrid(); });
  $("q").addEventListener("keydown", function (e) { if (e.key === "Enter" && status.assistente && !$("ia").hidden && this.value.trim().split(/\s+/).length >= 4) { e.preventDefault(); buscarIA(); } });
  $("sort").addEventListener("change", renderGrid);
  if ($("model-filter")) $("model-filter").addEventListener("change", function () { filter = this.value || "Todos"; limparIA(); renderGrid(); });
  $("grid").addEventListener("mousemove", function (e) {
    var art = (e.target as HTMLElement | null)?.closest("button.art") as HTMLElement | null;
    if (!art) return;
    var r = art.getBoundingClientRect();
    art.style.setProperty("--mx", (((e.clientX - r.left) / r.width) * 100).toFixed(1) + "%");
    art.style.setProperty("--my", (((e.clientY - r.top) / r.height) * 100).toFixed(1) + "%");
  });
  $("modal").addEventListener("click", function (e) { if (e.target === this) closeModal(); });
  $("conta-modal").addEventListener("click", function (e) { if (e.target === this) fecharConta(); });
  $("chatform").addEventListener("submit", function (e) { e.preventDefault(); enviarChat($("chatin").value); });

  /* ---------- Início ---------- */
  var statusPronto = C.api("/api/status").then(function (s) { status = s; }).catch(function () { /* sem funções: só WhatsApp */ });
  Promise.all([C.catalogo, statusPronto]).then(function (r) {
    var j = r[0]; P = j.products; KINDS = j.kinds; CATS = j.categorias || []; DESC = j.desc; LOJA = j.loja;
    $("drawer").inert = true;
    carregarCarrinho();
    carregarContaEFavs();
    $("fab").href = C.zap("Olá! Vim pelo site e quero saber mais sobre as camisas.");
    $("tb").textContent = (LOJA.freteGratis ? "Frete grátis acima de " + brl(LOJA.freteGratis) + ". " : "") + "Parcele em até " + LOJA.parcelas + "x. Pague pelo site ou peça pelo WhatsApp.";
    $("ia").hidden = !status.assistente; $("chatbtn").hidden = !status.assistente;
    $("cepbox").hidden = !status.frete;
    C.rodape($("rodape"));
    heroList = [P.find(function (p) { return p.clube === "Real Madrid"; }), P.find(function (p) { return p.clube === "Flamengo"; }), P.find(function (p) { return p.clube === "Brasil"; })].filter(Boolean);
    if (!heroList.length) heroList = P.slice(0, 3);
    renderHero(0);
    heroTimer = setInterval(function () { renderHero(heroIdx + 1); }, 6000);
    var stage = $("hero-stage");
    if (stage) {
      stage.addEventListener("mousemove", function (ev) {
        var r = stage.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        $("hero-jersey").style.transform = "rotateY(" + (x * 12).toFixed(2) + "deg) rotateX(" + (-y * 10).toFixed(2) + "deg)";
      });
      stage.addEventListener("mouseleave", function () { $("hero-jersey").style.transform = ""; });
    }
    renderCategories(); renderFilters(); renderGrid(); renderCart(); pedirCotacao();
    if (new URLSearchParams(location.search).get("carrinho") === "1") setOpen(true);
  }).catch(function () {
    $("grid").innerHTML = '<p class="empty">Não foi possível carregar o catálogo agora. Atualize a página ou fale com a gente no WhatsApp.</p>';
  });
})();
