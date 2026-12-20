// Regras de texto da linha "Sem telefone nem dado pessoal" do CONSTRAINTS.md. Mudar este
// arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - As regras de contato são as de scripts/regras-do-piso.mjs, as mesmas do .gitleaks.toml.
// - Estas regras valem só para o que o site publica (o HTML do dist/, os PDFs e o
//   conteúdo), e não para o repositório inteiro, onde um número de nove dígitos ou um
//   NNNN-NNNN é quase sempre outra coisa:
//   - cpf: formatado (NNN.NNN.NNN-NN) sempre; só com dígitos ou espaços, quando os dígitos
//     verificadores conferem;
//   - celular-sem-ddd: nove dígitos juntos começando com 9;
//   - fixo-sem-ddd: NNNN-NNNN começando com 2 a 5, menos dois anos (2023-2024);
//   - link-de-telefone: tel:, sms:, callto:, whatsapp:, wa.me/ e whatsapp.com/.
// - Antes, o texto é normalizado: NFKC (dígitos e espaços de largura inteira), sem os
//   caracteres invisíveis e com os espaços especiais trocados por espaço.
// - Limites conhecidos: o celular sem DDD com pontos (987.654.321), que é igual a um número
//   com separador de milhar, e o fixo sem DDD só com dígitos (oito dígitos).
import { contatoNaLinha } from './regras-do-piso.mjs';

const INVISIVEIS = /[\u00ad\u200b-\u200d\u2060\ufeff]/g;
const ESPACOS_ESPECIAIS = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g;
const HIFENS = '\\u2010-\\u2015\\u2212\\-';

const CPF = new RegExp(
  `(?<![0-9A-Za-z])([0-9]{3})([.\\s]?)([0-9]{3})\\2([0-9]{3})\\s?[${HIFENS}.\\s/]?\\s?([0-9]{2})(?![0-9A-Za-z])`,
  'g',
);
const CELULAR_SEM_DDD = /(?<![0-9A-Za-z.,])9[0-9]{8}(?![0-9A-Za-z]|[.,][0-9])/;
const FIXO_SEM_DDD = new RegExp(
  `(?<![0-9A-Za-z])([2-5][0-9]{3})\\s?[${HIFENS}]\\s?([0-9]{4})(?![0-9A-Za-z])`,
  'g',
);
const ANO = /^(?:19|20)[0-9]{2}$/;
const LINK_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):|wa\.me\/|whatsapp\.com\//i;

// Uma linha que começa com dois anos, como "2023 - 2024": é o período do item de cima.
const ANOS_NO_COMECO = new RegExp(
  `^\\s*(?:19|20)[0-9]{2}\\s*[${HIFENS}]\\s*(?:19|20)[0-9]{2}(?![0-9])`,
);

/** @param {string} texto */
export function normalizar(texto) {
  return texto.normalize('NFKC').replace(INVISIVEIS, '').replace(ESPACOS_ESPECIAIS, ' ');
}

/**
 * O valor de um endereço ou atributo com os %XX decodificados, ou ele mesmo.
 * @param {string} valor
 */
export function decodificar(valor) {
  try {
    return decodeURIComponent(valor);
  } catch {
    return valor;
  }
}

/** @param {string} digitos Onze dígitos. */
function cpfValido(digitos) {
  if (/^([0-9])\1{10}$/.test(digitos)) return false;
  return [9, 10].every((n) => {
    let soma = 0;
    for (let i = 0; i < n; i += 1) soma += Number(digitos[i]) * (n + 1 - i);
    return ((soma * 10) % 11) % 10 === Number(digitos[n]);
  });
}

/** @param {string} texto */
function temCpf(texto) {
  for (const achado of texto.matchAll(CPF)) {
    const [inteiro, a, , b, c, d] = achado;
    if (/^[0-9]{3}\.[0-9]{3}\.[0-9]{3}[^0-9.\s/][0-9]{2}$/.test(inteiro)) return true;
    if (cpfValido(`${a}${b}${c}${d}`)) return true;
  }
  return false;
}

/** @param {string} texto */
function temFixoSemDdd(texto) {
  return [...texto.matchAll(FIXO_SEM_DDD)].some(
    ([, inicio = '', fim = '']) => !(ANO.test(inicio) && ANO.test(fim)),
  );
}

/**
 * As regras acionadas por uma linha do arquivo `caminho`, sem o valor.
 * @param {string} caminho
 * @param {string} linha
 */
export function dadosNaLinha(caminho, linha) {
  const texto = normalizar(linha);
  const regras = new Set(contatoNaLinha(caminho, texto));
  if (temCpf(texto)) regras.add('cpf');
  if (CELULAR_SEM_DDD.test(texto)) regras.add('celular-sem-ddd');
  if (temFixoSemDdd(texto)) regras.add('fixo-sem-ddd');
  if (LINK_DE_TELEFONE.test(texto)) regras.add('link-de-telefone');
  return [...regras];
}

/**
 * As regras acionadas por cada linha e por cada par de linhas seguidas, para um número
 * quebrado em duas linhas. O par não vale quando a segunda linha começa com dois anos:
 * "Java 21" e "2023 - 2024" juntos têm a forma de um fixo com DDD.
 * Limite conhecido: um fixo cujas metades parecem dois anos, quebrado depois do DDD.
 * @param {string} caminho
 * @param {string[]} linhas
 * @returns {Array<{ indice: number, regra: string }>}
 */
export function dadosNasLinhas(caminho, linhas) {
  const sozinhas = linhas.map((linha) => (linha.trim() ? dadosNaLinha(caminho, linha) : []));
  const achados = sozinhas.flatMap((regras, indice) => regras.map((regra) => ({ indice, regra })));
  const comTexto = linhas.flatMap((linha, indice) => (linha.trim() ? [indice] : []));
  for (let i = 0; i + 1 < comTexto.length; i += 1) {
    const atual = /** @type {number} */ (comTexto[i]);
    const seguinte = /** @type {number} */ (comTexto[i + 1]);
    if (ANOS_NO_COMECO.test(normalizar(linhas[seguinte] ?? ''))) continue;
    const jaAchadas = new Set([...(sozinhas[atual] ?? []), ...(sozinhas[seguinte] ?? [])]);
    for (const regra of dadosNaLinha(caminho, `${linhas[atual]} ${linhas[seguinte]}`))
      if (!jaAchadas.has(regra)) achados.push({ indice: atual, regra });
  }
  return achados;
}
