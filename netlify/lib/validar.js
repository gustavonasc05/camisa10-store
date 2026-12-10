import { limpar } from "./http.js";

const UFS = new Set("AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" "));
const soDigitos = (v) => String(v ?? "").replace(/\D/g, "");

export const cepValido = (v) => /^\d{8}$/.test(soDigitos(v));
export const normalizarCep = (v) => soDigitos(v);

// Valida os dados do comprador e o endereço de entrega.
export function validarCliente(cliente, endereco) {
  const nome = limpar(cliente?.nome, 80);
  const email = limpar(cliente?.email, 120).toLowerCase();
  const tel = soDigitos(cliente?.telefone);
  if (nome.length < 3 || !nome.includes(" ")) return { erro: "Informe seu nome completo." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return { erro: "E-mail inválido." };
  if (tel.length < 10 || tel.length > 11) return { erro: "Telefone inválido. Use DDD + número." };

  const cep = soDigitos(endereco?.cep);
  const rua = limpar(endereco?.rua, 120);
  const numero = limpar(endereco?.numero, 12);
  const complemento = limpar(endereco?.complemento, 60);
  const bairro = limpar(endereco?.bairro, 80);
  const cidade = limpar(endereco?.cidade, 80);
  const uf = limpar(endereco?.uf, 2).toUpperCase();
  if (cep.length !== 8) return { erro: "CEP inválido." };
  if (!rua || !numero || !bairro || !cidade) return { erro: "Preencha o endereço completo." };
  if (!UFS.has(uf)) return { erro: "UF inválida." };

  return {
    cliente: { nome, email, telefone: tel },
    endereco: { cep, rua, numero, complemento, bairro, cidade, uf },
  };
}
