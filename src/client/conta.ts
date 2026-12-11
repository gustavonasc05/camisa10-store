// Fluxo passo a passo de autenticação (Login -> Cadastro Etapa 1 -> Cadastro Etapa 2 -> Meu Cadastro)
// Conectado ao endpoint /api/auth e persistência real no PostgreSQL (Prisma).
(function () {
  "use strict";
  var C = (window as any).C10, $ = C.$;
  var CONTA_KEY = "c10conta";
  var rascunho: Record<string, string> = {};

  var EYE_OFF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" x2="23" y1="1" y2="23"/></svg>';
  var EYE_ON = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>';

  function mostrar(step: string) {
    ["login", "forgot", "reset", "reg1", "reg2", "profile"].forEach(function (id) {
      var el = $("step-" + id);
      if (el) el.hidden = id !== step;
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------- Máscaras ---------- */
  function maskDoc(v: string) {
    var d = v.replace(/\D/g, "").slice(0, 14);
    if (d.length <= 11) {
      return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
    }
    return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
  }
  function maskData(v: string) {
    return v.replace(/\D/g, "").slice(0, 8).replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})\/(\d{2})(\d)/, "$1/$2/$3");
  }
  function maskTel(v: string) {
    var d = v.replace(/\D/g, "").slice(0, 11);
    if (d.length <= 10) return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2");
    return d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
  }
  function maskCep(v: string) {
    var d = v.replace(/\D/g, "").slice(0, 8);
    return d.length > 5 ? d.slice(0, 5) + "-" + d.slice(5) : d;
  }

  /* ---------- Checklist de força de senha ---------- */
  function checarSenha(s: string, prefixo = "rule-") {
    var regras = {
      len: s.length >= 8,
      low: /[a-z]/.test(s),
      upp: /[A-Z]/.test(s),
      num: /\d/.test(s),
      spc: /[^A-Za-z0-9]/.test(s),
    };
    (Object.keys(regras) as Array<keyof typeof regras>).forEach(function (k) {
      var li = $(prefixo + k);
      if (li) li.classList.toggle("ok", regras[k]);
    });
    return regras.len && regras.low && regras.upp && regras.num && regras.spc;
  }

  function preencherPerfil(u: any) {
    $("p-title").textContent = "Olá, " + u.nome;
    $("p-sub").textContent = u.email;
    $("p-nome").value = u.nome || "";
    $("p-sobrenome").value = u.sobrenome || "";
    $("p-email").value = u.email || "";
    $("p-doc").value = u.cpfCnpj ? maskDoc(u.cpfCnpj) : "";
    $("p-tel").value = u.telefone ? maskTel(u.telefone) : "";
    $("p-cep").value = u.cep ? maskCep(u.cep) : "";
  }

  /* ---------- Inicialização de ícones e eventos ---------- */
  document.addEventListener("DOMContentLoaded", function () {
    C.rodape($("rodape"));

    document.querySelectorAll("[data-toggle-pass]").forEach(function (btn) {
      btn.innerHTML = EYE_OFF;
    });

    document.addEventListener("click", function (e) {
      var alvo = e.target as HTMLElement | null;
      var eye = alvo?.closest("[data-toggle-pass]") as HTMLElement | null;
      if (eye) {
        var input = $(eye.getAttribute("data-toggle-pass")!);
        if (!input) return;
        var vis = input.type === "password";
        input.type = vis ? "text" : "password";
        eye.innerHTML = vis ? EYE_ON : EYE_OFF;
        eye.setAttribute("aria-label", vis ? "Ocultar senha" : "Mostrar senha");
        return;
      }
      var back = alvo?.closest("[data-back]") as HTMLElement | null;
      if (back) { mostrar(back.getAttribute("data-back")!); return; }

      var soc = alvo?.closest("[data-social]") as HTMLElement | null;
      if (soc) {
        var prov = String(soc.getAttribute("data-social") || "").toLowerCase();
        location.href = "/api/oauth?provider=" + encodeURIComponent(prov);
        return;
      }
    });

    $("go-reg1").addEventListener("click", function () { $("login-msg").textContent = ""; mostrar("reg1"); $("r-doc").focus(); });
    $("go-forgot").addEventListener("click", function () { $("forgot-msg").textContent = ""; mostrar("forgot"); $("forgot-id").focus(); });

    $("r-doc").addEventListener("input", function () { this.value = maskDoc(this.value); });
    $("r-nasc").addEventListener("input", function () { this.value = maskData(this.value); });
    $("r-tel").addEventListener("input", function () { this.value = maskTel(this.value); });
    $("p-tel").addEventListener("input", function () { this.value = maskTel(this.value); });
    $("p-cep").addEventListener("input", function () { this.value = maskCep(this.value); });
    $("r-pass").addEventListener("input", function () { checarSenha(this.value, "rule-"); });
    $("rs-pass").addEventListener("input", function () { checarSenha(this.value, "rs-rule-"); });

    /* ---------- Submit Redefinir Senha ---------- */
    var resetToken = "";
    $("reset-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var s1 = $("rs-pass").value, s2 = $("rs-pass2").value;
      $("reset-msg").textContent = "";
      if (!checarSenha(s1, "rs-rule-")) { $("reset-msg").textContent = "A nova senha não atende todos os requisitos mínimos."; $("rs-pass").focus(); return; }
      if (s1 !== s2) { $("reset-msg").textContent = "As senhas não conferem."; $("rs-pass2").focus(); return; }
      var b = $("reset-submit"); b.disabled = true; b.textContent = "Salvando…";
      C.api("/api/auth", { acao: "reset", token: resetToken, senha: s1 }).then(function (r) {
        C.guardar(CONTA_KEY, r.usuario);
        location.href = "/";
      }).catch(function (err) {
        $("reset-msg").textContent = err.message;
        b.disabled = false; b.textContent = "Salvar nova senha";
      });
    });

    /* ---------- Submit Login ---------- */
    $("login-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = $("login-id").value.trim(), senha = $("login-pass").value;
      $("login-msg").textContent = "";
      if (!id || !senha) { $("login-msg").textContent = "Informe seu CPF, CNPJ ou e-mail e sua senha."; return; }
      var b = $("login-submit"); b.disabled = true; b.textContent = "Entrando…";
      C.api("/api/auth", { acao: "login", identificador: id, senha: senha }).then(function (r) {
        C.guardar(CONTA_KEY, r.usuario);
        location.href = "/";
      }).catch(function (err) {
        $("login-msg").textContent = err.message;
        b.disabled = false; b.textContent = "Entrar";
      });
    });

    /* ---------- Submit Recuperar Senha ---------- */
    $("forgot-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var id = $("forgot-id").value.trim(), msg = $("forgot-msg");
      msg.className = "msg"; msg.textContent = "";
      C.api("/api/auth", { acao: "forgot", identificador: id }).then(function (r) {
        msg.className = "msg ok"; msg.textContent = r.mensagem;
      }).catch(function (err) {
        msg.className = "msg erro"; msg.textContent = err.message;
      });
    });

    /* ---------- Submit Cadastro Passo 1 ---------- */
    $("reg1-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var doc = $("r-doc").value.trim(), nasc = $("r-nasc").value.trim(), nome = $("r-nome").value.trim(),
        sobrenome = $("r-sobrenome").value.trim(), genero = $("r-genero").value, tel = $("r-tel").value.trim();
      $("reg1-msg").textContent = "";
      if (doc.replace(/\D/g, "").length !== 11 && doc.replace(/\D/g, "").length !== 14) { $("reg1-msg").textContent = "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido."; $("r-doc").focus(); return; }
      if (!/^\d{2}\/\d{2}\/\d{4}$/.test(nasc)) { $("reg1-msg").textContent = "Informe a data de nascimento no formato DD/MM/AAAA."; $("r-nasc").focus(); return; }
      if (nome.length < 2) { $("reg1-msg").textContent = "Informe seu nome."; $("r-nome").focus(); return; }
      if (sobrenome.length < 2) { $("reg1-msg").textContent = "Informe seu sobrenome."; $("r-sobrenome").focus(); return; }
      if (tel.replace(/\D/g, "").length < 10) { $("reg1-msg").textContent = "Informe um telefone celular com DDD."; $("r-tel").focus(); return; }

      var b = $("reg1-next"); b.disabled = true; b.textContent = "Validando…";
      C.api("/api/auth", { acao: "check-doc", cpfCnpj: doc }).then(function () {
        rascunho = { cpfCnpj: doc, dataNascimento: nasc, nome: nome, sobrenome: sobrenome, genero: genero, telefone: tel };
        b.disabled = false; b.textContent = "Continuar";
        mostrar("reg2");
        $("r-email").focus();
      }).catch(function (err) {
        $("reg1-msg").textContent = err.message;
        b.disabled = false; b.textContent = "Continuar";
      });
    });

    /* ---------- Submit Cadastro Passo 2 ---------- */
    $("reg2-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var email = $("r-email").value.trim(), s1 = $("r-pass").value, s2 = $("r-pass2").value;
      $("reg2-msg").textContent = "";
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { $("reg2-msg").textContent = "Informe um e-mail válido."; $("r-email").focus(); return; }
      if (!checarSenha(s1)) { $("reg2-msg").textContent = "A senha não atende todos os requisitos mínimos."; $("r-pass").focus(); return; }
      if (s1 !== s2) { $("reg2-msg").textContent = "As senhas não conferem."; $("r-pass2").focus(); return; }
      if (!$("r-termos").checked) { $("reg2-msg").textContent = "Aceite os Termos de Uso e a Política de Privacidade para continuar."; return; }

      var b = $("reg2-submit"); b.disabled = true; b.textContent = "Criando conta…";
      C.api("/api/auth", Object.assign({}, rascunho, {
        acao: "register",
        email: email,
        senha: s1,
        aceitaMarketing: $("r-mkt").checked,
        aceitouTermos: $("r-termos").checked,
      })).then(function (r) {
        C.guardar(CONTA_KEY, r.usuario);
        location.href = "/";
      }).catch(function (err) {
        $("reg2-msg").textContent = err.message;
        b.disabled = false; b.textContent = "Continuar";
      });
    });

    /* ---------- Perfil Logado ---------- */
    $("profile-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var msg = $("profile-msg"), b = $("profile-save");
      msg.className = "msg"; msg.textContent = ""; b.disabled = true; b.textContent = "Salvando…";
      C.api("/api/auth", {
        acao: "profile",
        nome: $("p-nome").value.trim(),
        sobrenome: $("p-sobrenome").value.trim(),
        telefone: $("p-tel").value.trim(),
        cep: $("p-cep").value.trim(),
      }).then(function (r) {
        C.guardar(CONTA_KEY, r.usuario);
        preencherPerfil(r.usuario);
        msg.className = "msg ok"; msg.textContent = "Cadastro atualizado no PostgreSQL.";
      }).catch(function (err) {
        msg.className = "msg erro"; msg.textContent = err.message;
      }).then(function () { b.disabled = false; b.textContent = "Salvar alterações"; });
    });

    $("profile-logout").addEventListener("click", function () {
      C.apagar(CONTA_KEY);
      C.api("/api/auth", { acao: "logout" }).catch(function () {}).then(function () { location.href = "/conta.html"; });
    });

    // Verifica sessão atual e query params (?reset=TOKEN | ?oauth=... | ?step=cadastro)
    var q = new URLSearchParams(location.search);
    if (q.get("reset")) {
      resetToken = q.get("reset") || "";
      mostrar("reset");
      $("rs-pass").focus();
      return;
    }
    if (q.get("oauth") === "indisponivel") {
      var p = q.get("provider") === "apple" ? "Apple" : "Google";
      $("login-msg").textContent = "Login com " + p + " ainda não foi ativado nas variáveis de ambiente. Use CPF, CNPJ ou e-mail abaixo.";
    } else if (q.get("oauth") === "erro") {
      $("login-msg").textContent = "Não foi possível concluir o login social. Tente novamente ou entre com CPF/e-mail.";
    }
    C.api("/api/auth").then(function (r) {
      if (r && r.usuario) {
        C.guardar(CONTA_KEY, r.usuario);
        preencherPerfil(r.usuario);
        mostrar("profile");
      } else if (q.get("step") === "cadastro") {
        mostrar("reg1");
      } else {
        mostrar("login");
      }
    }).catch(function () {
      mostrar(q.get("step") === "cadastro" ? "reg1" : "login");
    });
  });
})();
