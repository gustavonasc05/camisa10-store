"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useStore } from "../../context/StoreContext";
import { apiCall } from "../../lib/format";

const maskDoc = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 14);
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d)/, "$1.$2").replace(/(\d{3})(\d{1,2})$/, "$1-$2");
  return d.replace(/^(\d{2})(\d)/, "$1.$2").replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3").replace(/\.(\d{3})(\d)/, ".$1/$2").replace(/(\d{4})(\d)/, "$1-$2");
};
const maskData = (v: string) => v.replace(/\D/g, "").slice(0, 8).replace(/(\d{2})(\d)/, "$1/$2").replace(/(\d{2})\/(\d{2})(\d)/, "$1/$2/$3");
const maskTel = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 11);
  return d.length <= 10 ? d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{4})(\d)/, "$1-$2") : d.replace(/(\d{2})(\d)/, "($1) $2").replace(/(\d{5})(\d)/, "$1-$2");
};
const maskCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

const checarRegras = (s: string) => ({
  len: s.length >= 8,
  low: /[a-z]/.test(s),
  upp: /[A-Z]/.test(s),
  num: /\d/.test(s),
  spc: /[^A-Za-z0-9]/.test(s),
});

function EyeIcon({ visible }: { visible: boolean }) {
  return visible ? (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  ) : (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden="true">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" x2="23" y1="1" y2="23" />
    </svg>
  );
}

function ContaInner() {
  const { user, setUser, logout } = useStore();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [step, setStep] = useState<"login" | "forgot" | "reset" | "reg1" | "reg2" | "profile">("login");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ tipo: "erro" | "ok" | ""; texto: string }>({ tipo: "", texto: "" });
  const [showPass, setShowPass] = useState<Record<string, boolean>>({});

  // Login / Forgot / Reset
  const [loginId, setLoginId] = useState("");
  const [loginPass, setLoginPass] = useState("");
  const [forgotId, setForgotId] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [resetPass, setResetPass] = useState("");
  const [resetPass2, setResetPass2] = useState("");

  // Cadastro 2 etapas
  const [reg, setReg] = useState({
    cpfCnpj: "",
    dataNascimento: "",
    nome: "",
    sobrenome: "",
    genero: "",
    telefone: "",
    email: "",
    senha: "",
    senhaConfirm: "",
    aceitaMarketing: false,
    aceitouTermos: false,
  });

  // Perfil
  const [prof, setProf] = useState({ nome: "", sobrenome: "", telefone: "", cep: "" });

  useEffect(() => {
    const reset = searchParams.get("reset");
    const oauth = searchParams.get("oauth");
    const provider = searchParams.get("provider");
    if (reset) {
      setResetToken(reset);
      setStep("reset");
      return;
    }
    if (oauth === "indisponivel") {
      setMsg({ tipo: "erro", texto: `Login com ${provider === "apple" ? "Apple" : "Google"} ainda não foi ativado nas variáveis de ambiente. Use CPF, CNPJ ou e-mail abaixo.` });
    } else if (oauth === "erro") {
      setMsg({ tipo: "erro", texto: "Não foi possível concluir o login social. Tente novamente ou entre com CPF/e-mail." });
    }
    if (user) {
      setProf({
        nome: user.nome || "",
        sobrenome: user.sobrenome || "",
        telefone: user.telefone ? maskTel(user.telefone) : "",
        cep: user.cep ? maskCep(user.cep) : "",
      });
      setStep("profile");
    } else if (searchParams.get("step") === "cadastro") {
      setStep("reg1");
    }
  }, [searchParams, user]);

  const ir = (s: typeof step) => {
    setMsg({ tipo: "", texto: "" });
    setStep(s);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const toggleEye = (k: string) => setShowPass((p) => ({ ...p, [k]: !p[k] }));

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    if (!loginId.trim() || !loginPass) return setMsg({ tipo: "erro", texto: "Informe CPF, CNPJ ou e-mail e sua senha." });
    setBusy(true);
    try {
      const r = await apiCall<{ usuario: any }>("/api/auth", { acao: "login", identificador: loginId.trim(), senha: loginPass });
      setUser(r.usuario);
      router.push("/");
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    setBusy(true);
    try {
      const r = await apiCall<{ mensagem: string }>("/api/auth", { acao: "forgot", identificador: forgotId.trim() });
      setMsg({ tipo: "ok", texto: r.mensagem });
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    const r = checarRegras(resetPass);
    if (!Object.values(r).every(Boolean)) return setMsg({ tipo: "erro", texto: "A nova senha não atende todos os requisitos mínimos." });
    if (resetPass !== resetPass2) return setMsg({ tipo: "erro", texto: "As senhas não conferem." });
    setBusy(true);
    try {
      const res = await apiCall<{ usuario: any }>("/api/auth", { acao: "reset", token: resetToken, senha: resetPass });
      setUser(res.usuario);
      router.push("/");
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleReg1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    const doc = reg.cpfCnpj.replace(/\D/g, "");
    if (doc.length !== 11 && doc.length !== 14) return setMsg({ tipo: "erro", texto: "Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido." });
    if (!/^\d{2}\/\d{2}\/\d{4}$/.test(reg.dataNascimento)) return setMsg({ tipo: "erro", texto: "Informe a data de nascimento no formato DD/MM/AAAA." });
    if (reg.nome.trim().length < 2) return setMsg({ tipo: "erro", texto: "Informe seu nome." });
    if (reg.sobrenome.trim().length < 2) return setMsg({ tipo: "erro", texto: "Informe seu sobrenome." });
    if (reg.telefone.replace(/\D/g, "").length < 10) return setMsg({ tipo: "erro", texto: "Informe um telefone celular com DDD." });
    setBusy(true);
    try {
      await apiCall("/api/auth", { acao: "check-doc", cpfCnpj: reg.cpfCnpj });
      ir("reg2");
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleReg2 = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(reg.email.trim())) return setMsg({ tipo: "erro", texto: "Informe um e-mail válido." });
    if (!Object.values(checarRegras(reg.senha)).every(Boolean)) return setMsg({ tipo: "erro", texto: "A senha não atende todos os requisitos mínimos." });
    if (reg.senha !== reg.senhaConfirm) return setMsg({ tipo: "erro", texto: "As senhas não conferem." });
    if (!reg.aceitouTermos) return setMsg({ tipo: "erro", texto: "Aceite os Termos de Uso e a Política de Privacidade." });
    setBusy(true);
    try {
      const r = await apiCall<{ usuario: any }>("/api/auth", {
        acao: "register",
        cpfCnpj: reg.cpfCnpj,
        dataNascimento: reg.dataNascimento,
        nome: reg.nome.trim(),
        sobrenome: reg.sobrenome.trim(),
        genero: reg.genero,
        telefone: reg.telefone,
        email: reg.email.trim(),
        senha: reg.senha,
        aceitaMarketing: reg.aceitaMarketing,
        aceitouTermos: reg.aceitouTermos,
      });
      setUser(r.usuario);
      router.push("/");
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const handleProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg({ tipo: "", texto: "" });
    setBusy(true);
    try {
      const r = await apiCall<{ usuario: any }>("/api/auth", {
        acao: "profile",
        nome: prof.nome.trim(),
        sobrenome: prof.sobrenome.trim(),
        telefone: prof.telefone,
        cep: prof.cep,
      });
      setUser(r.usuario);
      setMsg({ tipo: "ok", texto: "Cadastro atualizado no PostgreSQL." });
    } catch (err: any) {
      setMsg({ tipo: "erro", texto: err.message });
    } finally {
      setBusy(false);
    }
  };

  const rReg = checarRegras(reg.senha);
  const rRes = checarRegras(resetPass);

  return (
    <main className="auth-shell">
      {step === "login" && (
        <section className="auth-card auth-card-sm">
          <div className="auth-head center">
            <h1>Acesse sua conta</h1>
            <p>Entre e aproveite o melhor da Camisa 10 Store.</p>
          </div>

          <div className="social-row">
            <a className="social-btn" href="/api/oauth?provider=google" style={{ textDecoration: "none" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" aria-hidden="true"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.2-1.5 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.2 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12S6.6 21.8 12 21.8c6.9 0 9.6-4.8 9.6-7.3 0-.5 0-.9-.1-1.3H12z" /></svg>
              <span>Entrar com Google</span>
            </a>
            <a className="social-btn" href="/api/oauth?provider=apple" style={{ textDecoration: "none" }}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.4 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.5-2.5-1.7-3.1-1.7-1.3-.1-2.6.8-3.2.8-.7 0-1.7-.8-2.8-.7-1.4 0-2.8.8-3.5 2.1-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.2 1.1 0 1.5-.7 2.8-.7 1.3 0 1.7.7 2.8.7 1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.4 1.2-2.4-.1 0-2.4-.9-2.4-3.5zM14.2 6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" /></svg>
              <span>Entrar com Apple</span>
            </a>
          </div>

          <div className="auth-divider"><span>ou</span></div>

          <form onSubmit={handleLogin} noValidate>
            <div className="field">
              <label htmlFor="login-id">CPF, CNPJ ou e-mail</label>
              <input id="login-id" type="text" autoComplete="username" placeholder="Digite seu CPF, CNPJ ou e-mail" value={loginId} onChange={(e) => setLoginId(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="login-pass">Informe sua senha</label>
              <div className="pass-wrap">
                <input id="login-pass" type={showPass.login ? "text" : "password"} autoComplete="current-password" placeholder="Digite sua senha" value={loginPass} onChange={(e) => setLoginPass(e.target.value)} />
                <button type="button" className="eye-btn" aria-label="Mostrar senha" onClick={() => toggleEye("login")}><EyeIcon visible={Boolean(showPass.login)} /></button>
              </div>
            </div>
            <div className="forgot-row">
              <button type="button" className="text-link" onClick={() => ir("forgot")}>Esqueci minha senha</button>
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="alert">{msg.texto}</div>}
            <button type="submit" className="btn pri" disabled={busy}>{busy ? "Entrando…" : "Entrar"}</button>
          </form>

          <p className="auth-foot">Não tem uma conta? <button type="button" className="text-link" onClick={() => ir("reg1")}>Crie sua conta Camisa 10</button></p>
        </section>
      )}

      {step === "forgot" && (
        <section className="auth-card auth-card-sm">
          <div className="auth-head">
            <h1>Recuperar senha</h1>
            <p>Informe seu CPF, CNPJ ou e-mail cadastrado para receber o link de redefinição.</p>
          </div>
          <form onSubmit={handleForgot} noValidate>
            <div className="field">
              <label htmlFor="forgot-id">CPF, CNPJ ou e-mail</label>
              <input id="forgot-id" type="text" value={forgotId} onChange={(e) => setForgotId(e.target.value)} />
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="status">{msg.texto}</div>}
            <div className="auth-actions">
              <button type="submit" className="btn pri" disabled={busy}>{busy ? "Enviando…" : "Enviar instruções"}</button>
              <button type="button" className="btn sec" onClick={() => ir("login")}>Voltar</button>
            </div>
          </form>
        </section>
      )}

      {step === "reset" && (
        <section className="auth-card auth-card-sm">
          <div className="step-pill">Redefinição segura</div>
          <div className="auth-head">
            <h1>Criar nova senha</h1>
            <p>Escolha uma nova senha forte para acessar sua conta Camisa 10.</p>
          </div>
          <form onSubmit={handleReset} noValidate>
            <div className="field">
              <label htmlFor="rs-pass">Nova senha</label>
              <div className="pass-wrap">
                <input id="rs-pass" type={showPass.rs1 ? "text" : "password"} value={resetPass} onChange={(e) => setResetPass(e.target.value)} />
                <button type="button" className="eye-btn" onClick={() => toggleEye("rs1")}><EyeIcon visible={Boolean(showPass.rs1)} /></button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="rs-pass2">Confirme nova senha</label>
              <div className="pass-wrap">
                <input id="rs-pass2" type={showPass.rs2 ? "text" : "password"} value={resetPass2} onChange={(e) => setResetPass2(e.target.value)} />
                <button type="button" className="eye-btn" onClick={() => toggleEye("rs2")}><EyeIcon visible={Boolean(showPass.rs2)} /></button>
              </div>
            </div>
            <div className="pass-rules">
              <p>A nova senha deve conter:</p>
              <ul>
                <li className={rRes.len ? "ok" : ""}>Mínimo 8 caracteres</li>
                <li className={rRes.low ? "ok" : ""}>Pelo menos uma letra minúscula</li>
                <li className={rRes.upp ? "ok" : ""}>Pelo menos uma letra maiúscula</li>
                <li className={rRes.num ? "ok" : ""}>Pelo menos um dígito numérico</li>
                <li className={rRes.spc ? "ok" : ""}>Pelo menos um caractere especial ($, #, @, !, etc.)</li>
              </ul>
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="alert">{msg.texto}</div>}
            <div className="auth-actions">
              <button type="submit" className="btn pri" disabled={busy}>{busy ? "Salvando…" : "Salvar nova senha"}</button>
              <button type="button" className="btn sec" onClick={() => ir("login")}>Voltar ao login</button>
            </div>
          </form>
        </section>
      )}

      {step === "reg1" && (
        <section className="auth-card auth-card-lg">
          <div className="step-pill">Etapa 1 de 2 · Dados pessoais</div>
          <div className="auth-head">
            <h1>Vamos criar sua conta</h1>
            <p>Os campos abaixo são essenciais para criarmos sua conta Camisa 10.</p>
          </div>
          <form onSubmit={handleReg1} noValidate>
            <div className="auth-grid">
              <div className="field"><label htmlFor="r-doc">Informe seu CPF ou CNPJ</label><input id="r-doc" type="text" inputMode="numeric" placeholder="000.000.000-00" value={reg.cpfCnpj} onChange={(e) => setReg({ ...reg, cpfCnpj: maskDoc(e.target.value) })} /></div>
              <div className="field"><label htmlFor="r-nasc">Data de nascimento</label><input id="r-nasc" type="text" inputMode="numeric" placeholder="00/00/0000" value={reg.dataNascimento} onChange={(e) => setReg({ ...reg, dataNascimento: maskData(e.target.value) })} /></div>
              <div className="field"><label htmlFor="r-nome">Nome</label><input id="r-nome" type="text" placeholder="Nome" value={reg.nome} onChange={(e) => setReg({ ...reg, nome: e.target.value })} /></div>
              <div className="field"><label htmlFor="r-sob">Sobrenome</label><input id="r-sob" type="text" placeholder="Sobrenome" value={reg.sobrenome} onChange={(e) => setReg({ ...reg, sobrenome: e.target.value })} /></div>
              <div className="field">
                <label htmlFor="r-gen">Gênero</label>
                <select id="r-gen" value={reg.genero} onChange={(e) => setReg({ ...reg, genero: e.target.value })}>
                  <option value="">Selecione seu gênero</option>
                  <option value="masculino">Masculino</option>
                  <option value="feminino">Feminino</option>
                  <option value="nao_binario">Não-binário</option>
                  <option value="prefiro_nao_informar">Prefiro não informar</option>
                </select>
              </div>
              <div className="field"><label htmlFor="r-tel">Telefone celular</label><input id="r-tel" type="tel" placeholder="(00) 00000-0000" value={reg.telefone} onChange={(e) => setReg({ ...reg, telefone: maskTel(e.target.value) })} /></div>
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="alert">{msg.texto}</div>}
            <div className="auth-actions">
              <button type="submit" className="btn pri" disabled={busy}>{busy ? "Validando…" : "Continuar"}</button>
              <button type="button" className="btn sec" onClick={() => ir("login")}>Voltar</button>
            </div>
          </form>
        </section>
      )}

      {step === "reg2" && (
        <section className="auth-card auth-card-lg">
          <div className="step-pill">Etapa 2 de 2 · Dados de acesso</div>
          <div className="auth-head">
            <h1>Dados de acesso à conta</h1>
            <p>Agora informe e-mail e senha. Você utilizará esses dados para acessar sua conta Camisa 10.</p>
          </div>
          <form onSubmit={handleReg2} noValidate>
            <div className="field"><label htmlFor="r-email">E-mail</label><input id="r-email" type="email" placeholder="seuemail@exemplo.com" value={reg.email} onChange={(e) => setReg({ ...reg, email: e.target.value })} /></div>
            <div className="auth-grid">
              <div className="field">
                <label htmlFor="r-pass">Nova senha</label>
                <div className="pass-wrap">
                  <input id="r-pass" type={showPass.r1 ? "text" : "password"} value={reg.senha} onChange={(e) => setReg({ ...reg, senha: e.target.value })} />
                  <button type="button" className="eye-btn" onClick={() => toggleEye("r1")}><EyeIcon visible={Boolean(showPass.r1)} /></button>
                </div>
              </div>
              <div className="field">
                <label htmlFor="r-pass2">Confirme nova senha</label>
                <div className="pass-wrap">
                  <input id="r-pass2" type={showPass.r2 ? "text" : "password"} value={reg.senhaConfirm} onChange={(e) => setReg({ ...reg, senhaConfirm: e.target.value })} />
                  <button type="button" className="eye-btn" onClick={() => toggleEye("r2")}><EyeIcon visible={Boolean(showPass.r2)} /></button>
                </div>
              </div>
            </div>
            <div className="pass-rules">
              <p>A nova senha deve conter:</p>
              <ul>
                <li className={rReg.len ? "ok" : ""}>Mínimo 8 caracteres</li>
                <li className={rReg.low ? "ok" : ""}>Pelo menos uma letra minúscula</li>
                <li className={rReg.upp ? "ok" : ""}>Pelo menos uma letra maiúscula</li>
                <li className={rReg.num ? "ok" : ""}>Pelo menos um dígito numérico</li>
                <li className={rReg.spc ? "ok" : ""}>Pelo menos um caractere especial ($, #, @, !, etc.)</li>
              </ul>
            </div>
            <div className="checks">
              <label className="check-row">
                <input type="checkbox" checked={reg.aceitaMarketing} onChange={(e) => setReg({ ...reg, aceitaMarketing: e.target.checked })} />
                <span><b>Quero receber comunicações da Camisa 10 Store</b><small>Li e estou de acordo com o <Link href="/privacidade" target="_blank">Termo de consentimento</Link>.</small></span>
              </label>
              <label className="check-row">
                <input type="checkbox" checked={reg.aceitouTermos} onChange={(e) => setReg({ ...reg, aceitouTermos: e.target.checked })} />
                <span><b>Termos de uso e política de privacidade*</b><small>Li e concordo com os <Link href="/termos" target="_blank">Termos de Uso</Link> e aceito a <Link href="/privacidade" target="_blank">Política de Privacidade</Link>.</small></span>
              </label>
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="alert">{msg.texto}</div>}
            <div className="auth-actions">
              <button type="submit" className="btn pri" disabled={busy}>{busy ? "Criando conta…" : "Continuar"}</button>
              <button type="button" className="btn sec" onClick={() => ir("reg1")}>Voltar</button>
            </div>
          </form>
        </section>
      )}

      {step === "profile" && user && (
        <section className="auth-card auth-card-lg">
          <div className="step-pill">Conta conectada ao PostgreSQL</div>
          <div className="auth-head">
            <h1>Olá, {user.nome}</h1>
            <p>{user.email}</p>
          </div>
          <form onSubmit={handleProfile} noValidate>
            <div className="auth-grid">
              <div className="field"><label htmlFor="p-nome">Nome</label><input id="p-nome" type="text" value={prof.nome} onChange={(e) => setProf({ ...prof, nome: e.target.value })} /></div>
              <div className="field"><label htmlFor="p-sob">Sobrenome</label><input id="p-sob" type="text" value={prof.sobrenome} onChange={(e) => setProf({ ...prof, sobrenome: e.target.value })} /></div>
              <div className="field"><label htmlFor="p-email">E-mail</label><input id="p-email" type="email" value={user.email} readOnly /></div>
              <div className="field"><label htmlFor="p-doc">CPF / CNPJ</label><input id="p-doc" type="text" value={user.cpfCnpj ? maskDoc(user.cpfCnpj) : ""} readOnly /></div>
              <div className="field"><label htmlFor="p-tel">Telefone celular</label><input id="p-tel" type="tel" value={prof.telefone} onChange={(e) => setProf({ ...prof, telefone: maskTel(e.target.value) })} /></div>
              <div className="field"><label htmlFor="p-cep">CEP padrão</label><input id="p-cep" type="text" inputMode="numeric" placeholder="00000-000" value={prof.cep} onChange={(e) => setProf({ ...prof, cep: maskCep(e.target.value) })} /></div>
            </div>
            {msg.texto && <div className={`msg ${msg.tipo}`} role="status">{msg.texto}</div>}
            <div className="auth-actions">
              <button type="submit" className="btn pri" disabled={busy}>{busy ? "Salvando…" : "Salvar alterações"}</button>
              <Link className="btn sec" href="/rastreio">Acompanhar meus pedidos</Link>
              <button type="button" className="btn sec" onClick={async () => { await logout(); ir("login"); }}>Sair da conta</button>
            </div>
          </form>
        </section>
      )}
    </main>
  );
}

export default function ContaPage() {
  return (
    <Suspense fallback={<main className="auth-shell"><p className="muted">Carregando…</p></main>}>
      <ContaInner />
    </Suspense>
  );
}
