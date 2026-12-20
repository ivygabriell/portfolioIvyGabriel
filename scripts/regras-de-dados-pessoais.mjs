// Regras de texto da linha "Sem telefone nem dado pessoal" do CONSTRAINTS.md. Mudar este
// arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - As regras de contato são as de scripts/regras-do-piso.mjs, as mesmas do .gitleaks.toml.
// - Valem para todo arquivo de texto do repositório e do dist/, na árvore e no histórico,
//   com duas regras de alcance (decisão da Lead no PR #88):
//   - link-de-telefone acusa qualquer tel:, sms:, callto:, whatsapp:, wa.me/ ou whatsapp.com/
//     no que se publica como texto (as páginas e os SVG do dist/, os PDFs e conteudo/); nos
//     outros arquivos, só com seis dígitos ou mais, porque o bundle do React traz "tel:" e
//     testes e documentos citam o esquema;
//   - celular-sem-ddd e fixo-sem-ddd não valem em tests/fixtures/, que guarda de propósito
//     números assim. As outras regras valem lá também.
// - As regras:
//   - cpf: formatado (NNN.NNN.NNN-NN) sempre; com espaços, hífens ou só dígitos, quando os
//     dígitos verificadores conferem;
//   - celular-sem-ddd: nove dígitos começando com 9, juntos ou como 9NNNN.NNNN;
//   - fixo-sem-ddd: NNNN-NNNN, NNNN NNNN ou NNNN.NNNN começando com 2 a 5, menos um período
//     de anos (2023-2024; ehPeriodo, em regras-do-piso.mjs);
//   - link-de-telefone: tel:, sms:, callto:, whatsapp:, wa.me/ e whatsapp.com/.
// - Antes, o texto é normalizado: NFKC (dígitos e espaços de largura inteira), sem os
//   caracteres de formatação (Unicode Cf) e com os espaços especiais trocados por espaço.
// - Limites conhecidos: o celular sem DDD com pontos (987.654.321), que é igual a um número
//   com separador de milhar; o fixo sem DDD só com dígitos (oito dígitos); o telefone de
//   outro país com espaços ou traços (+1 202 555 0100), que só acusa junto (E.164); e os
//   algarismos de outras escritas, como os arábico-índicos, que o NFKC não troca.
import { contatoNaLinha, ehPeriodo } from './regras-do-piso.mjs';

// Toda a categoria Unicode Cf (formatação: largura zero, marcas de direção, etiquetas) e o
// separador de vogal mongol, que já foi Zs.
const INVISIVEIS = /[\p{Cf}\u180e]/gu;
const ESPACOS_ESPECIAIS = /[\u00a0\u1680\u2000-\u200a\u202f\u205f\u3000]/g;
const HIFENS = '\\u2010-\\u2015\\u2212\\-';

const CPF = new RegExp(
  `(?<![0-9A-Za-z])([0-9]{3})([.\\s${HIFENS}]?)([0-9]{3})\\2([0-9]{3})\\s?[${HIFENS}.\\s/]?\\s?([0-9]{2})(?![0-9A-Za-z])`,
  'g',
);
const CELULAR_SEM_DDD = /(?<![0-9A-Za-z.,])9[0-9]{4}\.?[0-9]{4}(?![0-9A-Za-z]|[.,][0-9])/;
const FIXO_SEM_DDD = new RegExp(
  `(?<![0-9A-Za-z])([2-5][0-9]{3})(?:\\s?[${HIFENS}]\\s?|\\s|\\.)([0-9]{4})(?![0-9A-Za-z])`,
  'g',
);
const LINK_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):|wa\.me\/|whatsapp\.com\//i;
// Fora do que se publica como texto, só o link com um número: seis dígitos ou mais depois
// do esquema, com ou sem separadores. O bundle do React traz "tel:" no mapa de tipos de
// campo, e testes e documentos citam o esquema sozinho.
const LINK_DE_TELEFONE_COM_NUMERO =
  /(?<![0-9A-Za-z+.-])(?:(?:tel|sms|callto|whatsapp):(?:\/\/)?|wa\.me\/|whatsapp\.com\/[^\s"'<>]*?phone=)\+?(?:[0-9][\s().-]{0,2}){6}/i;
// As fixtures guardam de propósito números sem DDD que não acusam o resto do repositório;
// o CPF, o e-mail e o telefone com DDD continuam valendo nelas.
const FIXTURES = 'tests/fixtures/';

// Uma linha que começa com dois anos, como "2023 - 2024": é o período do item de cima.
const ANOS_NO_COMECO = new RegExp(`^\\s*([0-9]{4})\\s*[${HIFENS}]\\s*([0-9]{4})(?![0-9])`);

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
    ([, inicio = '', fim = '']) => !ehPeriodo(inicio, fim),
  );
}

/**
 * As regras acionadas por uma linha do arquivo `caminho`, sem o valor.
 * @param {string} caminho
 * @param {string} linha
 * @param {boolean} publicado Se a linha é texto que o site publica (as páginas, os PDFs e o
 *   conteúdo): nele, qualquer link de telefone acusa; fora dele, só o link com número.
 */
export function dadosNaLinha(caminho, linha, publicado) {
  const texto = normalizar(linha);
  const regras = new Set(contatoNaLinha(caminho, texto));
  if (temCpf(texto)) regras.add('cpf');
  if (!caminho.startsWith(FIXTURES)) {
    if (CELULAR_SEM_DDD.test(texto)) regras.add('celular-sem-ddd');
    if (temFixoSemDdd(texto)) regras.add('fixo-sem-ddd');
  }
  if ((publicado ? LINK_DE_TELEFONE : LINK_DE_TELEFONE_COM_NUMERO).test(texto))
    regras.add('link-de-telefone');
  return [...regras];
}

/**
 * As regras acionadas por cada linha e por cada par de linhas seguidas, para um número
 * quebrado em duas linhas. O par não vale quando a segunda linha começa com dois anos:
 * "Java 21" e "2023 - 2024" juntos têm a forma de um fixo com DDD.
 * Limite conhecido: um fixo cujas metades parecem dois anos, quebrado depois do DDD.
 * @param {string} caminho
 * @param {string[]} linhas
 * @param {boolean} publicado Como em dadosNaLinha.
 * @returns {Array<{ indice: number, regra: string }>}
 */
export function dadosNasLinhas(caminho, linhas, publicado) {
  /** @param {string} linha */
  const regrasDe = (linha) => dadosNaLinha(caminho, linha, publicado);
  const sozinhas = linhas.map((linha) => (linha.trim() ? regrasDe(linha) : []));
  const achados = sozinhas.flatMap((regras, indice) => regras.map((regra) => ({ indice, regra })));
  const comTexto = linhas.flatMap((linha, indice) => (linha.trim() ? [indice] : []));
  for (let i = 0; i + 1 < comTexto.length; i += 1) {
    const atual = /** @type {number} */ (comTexto[i]);
    const seguinte = /** @type {number} */ (comTexto[i + 1]);
    const [, inicio = '', fim = ''] = ANOS_NO_COMECO.exec(normalizar(linhas[seguinte] ?? '')) ?? [];
    if (ehPeriodo(inicio, fim)) continue;
    const jaAchadas = new Set([...(sozinhas[atual] ?? []), ...(sozinhas[seguinte] ?? [])]);
    for (const regra of regrasDe(`${linhas[atual]} ${linhas[seguinte]}`))
      if (!jaAchadas.has(regra)) achados.push({ indice: atual, regra });
  }
  return achados;
}
