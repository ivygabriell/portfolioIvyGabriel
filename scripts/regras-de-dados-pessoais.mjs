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
//     dígitos verificadores conferem, menos os onze dígitos juntos no id de um link de
//     certificado de um host de HOSTS_DE_CERTIFICADO (classificarLinkDeCertificado, só com a
//     opção certificado); num host fora da lista, a regra diz que o host precisa entrar nela;
//   - celular-sem-ddd: nove dígitos começando com 9, juntos ou como 9NNNN.NNNN, também
//     colados depois de um ponto ou de uma vírgula que não seguem um dígito;
//   - fixo-sem-ddd: NNNN-NNNN ou NNNN.NNNN começando com 2 a 5 (com espaço entre as metades
//     não, porque são dois números), menos um período de anos (2023-2024; ehPeriodo, em
//     regras-do-piso.mjs, aceita o fim até 40 anos depois do início) e uma faixa com hífen
//     (4000-5000 chamados, Portas 3000-3010; ehFaixa, abaixo);
//   - link-de-telefone: tel:, sms:, callto:, whatsapp:, wa.me/ e whatsapp.com/.
// - Antes, o texto é normalizado: NFKC (dígitos e espaços de largura inteira), sem os
//   caracteres de formatação (Unicode Cf) e com os espaços especiais trocados por espaço. As
//   regras leem a linha como veio e com as formas codificadas trocadas (%XX, entidades HTML
//   e escapes \u e \x).
// - Um número quebrado em duas linhas seguidas é lido junto; numa linha em branco
//   (parágrafo) e entre blocos de uma página, não.
// - Limites conhecidos (aceitos pela Lead no PR #88): o celular sem DDD com pontos
//   (987.654.321), que é igual a um número com separador de milhar; o fixo sem DDD só com
//   dígitos (oito dígitos); o fixo sem DDD com a forma de uma faixa (o começo múltiplo de
//   100, o fim múltiplo de 10 e maior); o telefone de outro país com espaços ou traços
//   (+1 202 555 0100), que só acusa junto (E.164); os algarismos de outras escritas, como os
//   arábico-índicos, que o NFKC não troca; e os dígitos de emoji e com marcas combinantes.
// - Limites da exceção do link de certificado (PR #119, para a Lead aceitar): o rótulo do CPF
//   só desliga a exceção na mesma linha (ou no mesmo bloco de uma página); o host das
//   fixtures (certificados.test) fica na lista, e um link para ele no que se publica passa;
//   e o mesmo link, escrito de novo de forma codificada na mesma linha, passa.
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
// Depois de um ponto ou de uma vírgula também ("Cel." ou "nome," colados no número), menos
// quando um dígito vem antes deles: aí é um decimal.
const CELULAR_SEM_DDD = /(?<![0-9A-Za-z]|[0-9][.,])9[0-9]{4}\.?[0-9]{4}(?![0-9A-Za-z]|[.,][0-9])/;
// Só com hífen (ou traço) ou ponto entre as metades: "Porta 3000 5173" não é telefone.
const FIXO_SEM_DDD = new RegExp(
  `(?<![0-9A-Za-z])([2-5][0-9]{3})(\\s?[${HIFENS}]\\s?|\\.)([0-9]{4})(?![0-9A-Za-z])`,
  'g',
);
const LINK_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):|wa\.me\/|whatsapp\.com\//i;
// Fora do que se publica como texto, só o link com um número: seis dígitos ou mais depois
// do esquema, com ou sem separadores. O bundle do React traz "tel:" no mapa de tipos de
// campo, e testes e documentos citam o esquema sozinho. Sem retrocesso: o esquema é achado
// primeiro, e o número é conferido só nos caracteres logo depois dele.
const ESQUEMA_DE_TELEFONE =
  /(?<![0-9A-Za-z+.-])(?:tel|sms|callto|whatsapp):(?:\/\/)?|wa\.me\/|whatsapp\.com\//gi;
const NUMERO_NO_COMECO = /^\+?(?:[0-9][\s().-]{0,2}){6}/;
// No whatsapp.com, o número vem no parâmetro phone= do mesmo endereço.
const ENDERECO_NO_COMECO = /^[^\s"'<>]{0,300}/;
// As fixtures guardam de propósito números sem DDD que não acusam o resto do repositório;
// o CPF, o e-mail e o telefone com DDD continuam valendo nelas.
const FIXTURES = 'tests/fixtures/';

// Uma linha que começa com dois anos, como "2023 - 2024": é o período do item de cima.
const ANOS_NO_COMECO = new RegExp(`^\\s*([0-9]{4})\\s*[${HIFENS}]\\s*([0-9]{4})(?![0-9])`);

/**
 * Se o texto traz um link de telefone com número.
 * @param {string} texto
 */
function temLinkComNumero(texto) {
  for (const achado of texto.matchAll(ESQUEMA_DE_TELEFONE)) {
    const depois = texto.slice(achado.index + achado[0].length);
    if (!achado[0].toLowerCase().startsWith('whatsapp.com')) {
      if (NUMERO_NO_COMECO.test(depois.slice(0, 40))) return true;
      continue;
    }
    const endereco = ENDERECO_NO_COMECO.exec(depois)?.[0] ?? '';
    const telefone = endereco.indexOf('phone=');
    if (telefone >= 0 && NUMERO_NO_COMECO.test(endereco.slice(telefone + 'phone='.length)))
      return true;
  }
  return false;
}

// As entidades HTML com nome que formam um telefone ou um e-mail.
const ENTIDADES = new Map([
  ['commat', '@'],
  ['plus', '+'],
  ['period', '.'],
  ['colon', ':'],
  ['lpar', '('],
  ['rpar', ')'],
  ['hyphen', '-'],
  ['dash', '\u2010'],
  ['sol', '/'],
  ['nbsp', '\u00a0'],
  ['amp', '&'],
]);

/**
 * O texto com as formas codificadas trocadas pelo caractere: %XX, entidades HTML (&#64;,
 * &#x40;, &commat;) e escapes (\u0040, \u{40}, \x40). As regras leem o texto como veio e
 * assim, para um "@" ou um "+" codificado não esconder o dado.
 * @param {string} texto
 */
export function decodificarFormas(texto) {
  if (!/[%&\\]/.test(texto)) return texto;
  return texto
    .replace(/(?:%[0-9A-Fa-f]{2})+/g, (trecho) => {
      try {
        return decodeURIComponent(trecho);
      } catch {
        return Buffer.from(trecho.replace(/%/g, ''), 'hex').toString('latin1');
      }
    })
    .replace(/&#(?:[xX]([0-9A-Fa-f]{1,6})|([0-9]{1,7}));?/g, (trecho, hexa, decimal) => {
      const codigo = hexa ? Number.parseInt(hexa, 16) : Number(decimal);
      return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : trecho;
    })
    .replace(/&([a-z]+);/gi, (trecho, nome) => ENTIDADES.get(nome.toLowerCase()) ?? trecho)
    .replace(
      /\\u\{([0-9A-Fa-f]{1,6})\}|\\u([0-9A-Fa-f]{4})|\\x([0-9A-Fa-f]{2})/g,
      (trecho, chaves, u, x) => {
        const codigo = Number.parseInt(chaves ?? u ?? x, 16);
        return codigo <= 0x10ffff ? String.fromCodePoint(codigo) : trecho;
      },
    );
}

/**
 * O texto com as sequências de caracteres isolados juntadas: "T e l e f o n e" vira
 * "Telefone". É o que o pdfjs-dist extrai de um PDF com espaço entre as letras (Tc).
 * @param {string} texto
 */
export function juntarLetras(texto) {
  return texto.replace(/(?<!\S)\S(?: \S)+(?!\S)/g, (trecho) => trecho.replace(/ /g, ''));
}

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

// Os hosts dos links de certificado em que um id de 11 dígitos com a forma de um CPF passa
// (issue #103). Lista fechada, comparada exata: o host em minúsculas como veio, sem
// subdomínio, porta, usuário nem senha. Cada host real entra aqui, um por um, com a
// aprovação da pessoa (é a área "regras"), e só de plataforma que sorteia o id, nunca de uma
// que usa o CPF do titular no endereço.
export const HOSTS_DE_CERTIFICADO = ['certificados.test'];

// O começo de um link de certificado, logo antes do id: https://, o host (o que vier até a
// barra, para comparar com a lista), qualquer caminho e /verify/.
const SEGMENTO = String.raw`[^/\s?#"'<>\x60)\]]+`;
const LINK_ANTES_DO_ID = new RegExp(String.raw`https://(${SEGMENTO})(?:/${SEGMENTO})*/verify/$`);
// O que pode vir logo antes do https://: o começo do texto, um espaço ou o que abre um
// endereço num texto (aspas, crase, (, [, < e o > de uma etiqueta). Um = ou uma barra, não:
// o link estaria dentro de outro endereço (?u=https://..., /go/https://...), cujo host é
// outro.
const ANTES_DO_LINK = /[\s"'`([<>]/;
// Quantos caracteres antes do id se procura o link. Um link mais longo acusa.
const JANELA = 2000;
// O fim do caminho de um endereço: o fim do texto, um espaço, o começo do parâmetro (?) ou
// da âncora (#), o que fecha o endereço num texto (aspas, crase, <, >, ), ]) ou uma
// pontuação de fim de frase seguida de espaço ou do fim do texto. A barra, o ponto de uma
// extensão e qualquer outro caractere não são.
const FIM_DO_CAMINHO = /^(?:$|[\s?#"'`<>)\]]|[.,;:!](?:\s|$))/;
// O rótulo de um CPF em qualquer lugar da linha, mesmo dentro de uma palavra (titularCpf):
// com ele, a exceção não vale.
const ROTULO_DE_CPF = /c\.?\s?p\.?\s?f|cadastro\s+de\s+pessoas?\s+f[ií]sicas?/i;

export const CPF_EM_HOST_FORA_DA_LISTA =
  'cpf (num link de certificado: o host precisa estar em HOSTS_DE_CERTIFICADO, em scripts/regras-de-dados-pessoais.mjs, e só entra com a aprovação da pessoa; se o número pode ser um CPF, tire o link)';

/**
 * Classifica o achado de um CPF só de dígitos: 'aceito', quando é o id de um link de
 * certificado de um host da lista; 'host-fora-da-lista', quando é o id de um link de
 * certificado de outro host; null, quando não é um link de certificado.
 * O link é https://<host>/<caminho>/verify/ seguido dos onze dígitos juntos e do fim do
 * caminho, com ANTES_DO_LINK antes dele, escrito assim na linha como veio (sem passar por
 * %XX, entidades, NFKC nem caracteres invisíveis), e numa linha sem o rótulo de um CPF. Um
 * id de 11 dígitos tem a forma de um CPF em cerca de 0,9% dos casos (issue #103). A exceção
 * do telefone (CERTIFICADO, em regras-do-piso.mjs) é outra: aceita qualquer quantidade de
 * dígitos, sem host.
 * Limite conhecido: a linha como veio é conferida sem a posição; o mesmo link escrito de
 * novo de outra forma (codificado) na mesma linha passa, porque o id já está nela em claro.
 * @param {string} linha A linha como veio, sem normalizar nem decodificar.
 * @param {string} texto A variante lida: a linha normalizada, e talvez decodificada.
 * @param {RegExpExecArray} achado Um achado da regex CPF em `texto`.
 * @returns {'aceito' | 'host-fora-da-lista' | null}
 */
function classificarLinkDeCertificado(linha, texto, achado) {
  if (!/^[0-9]{11}$/.test(achado[0]) || ROTULO_DE_CPF.test(texto)) return null;
  const inicio = Math.max(0, achado.index - JANELA);
  const link = LINK_ANTES_DO_ID.exec(texto.slice(inicio, achado.index));
  if (!link || !FIM_DO_CAMINHO.test(texto.slice(achado.index + achado[0].length))) return null;
  const antes = texto[inicio + link.index - 1];
  if (antes !== undefined && !ANTES_DO_LINK.test(antes)) return null;
  if (!linha.includes(`${link[0]}${achado[0]}`)) return null;
  return HOSTS_DE_CERTIFICADO.includes(link[1] ?? '') ? 'aceito' : 'host-fora-da-lista';
}

/**
 * A regra acionada por um CPF no texto, ou null. Um CPF fora de um link de certificado
 * ganha de tudo ('cpf'); depois, o id num link de um host fora da lista (a regra diz que o
 * host precisa entrar nela); o id num link de um host da lista não aciona nada.
 * @param {string} linha A linha como veio.
 * @param {string} texto A variante lida.
 * @param {boolean} certificado Se a exceção do link de certificado vale.
 */
function cpfNoTexto(linha, texto, certificado) {
  let regra = null;
  for (const achado of texto.matchAll(CPF)) {
    const [inteiro, a, , b, c, d] = achado;
    if (/^[0-9]{3}\.[0-9]{3}\.[0-9]{3}[^0-9.\s/][0-9]{2}$/.test(inteiro)) return 'cpf';
    if (!cpfValido(`${a}${b}${c}${d}`)) continue;
    const link = certificado ? classificarLinkDeCertificado(linha, texto, achado) : null;
    if (link === null) return 'cpf';
    if (link === 'host-fora-da-lista') regra = CPF_EM_HOST_FORA_DA_LISTA;
  }
  return regra;
}

/**
 * Se dois números com hífen entre eles formam uma faixa, como "4000-5000 chamados" ou
 * "Portas 3000-3010": o começo redondo (múltiplo de 100), o fim múltiplo de 10 e maior que
 * o começo. Um fixo assim (um em cada 1.700, mais ou menos) passa: é um limite conhecido.
 * @param {string} inicio
 * @param {string} separador
 * @param {string} fim
 */
function ehFaixa(inicio, separador, fim) {
  return (
    separador !== '.' &&
    Number(inicio) % 100 === 0 &&
    Number(fim) % 10 === 0 &&
    Number(fim) > Number(inicio)
  );
}

/** @param {string} texto */
function temFixoSemDdd(texto) {
  return [...texto.matchAll(FIXO_SEM_DDD)].some(
    ([, inicio = '', separador = '', fim = '']) =>
      !ehPeriodo(inicio, fim) && !ehFaixa(inicio, separador, fim),
  );
}

/**
 * @typedef {{ publicado?: boolean, semDdd?: boolean, juntar?: boolean, decodificar?: boolean, certificado?: boolean }} Opcoes
 * - publicado: a linha é texto que o site publica (as páginas, os PDFs e o conteúdo); nele,
 *   qualquer link de telefone acusa, e fora dele só o link com número.
 * - semDdd: aplica as regras do número sem DDD (padrão: sim). Os atributos numéricos de um
 *   desenho SVG ficam sem elas.
 * - juntar: em dadosNasLinhas, confere também cada par de linhas seguidas (padrão: sim).
 * - decodificar: lê também a linha com as formas codificadas trocadas (padrão: sim).
 * - certificado: aceita o id de um link de certificado com a forma de um CPF (padrão: não).
 *   Ligada só onde se lê o texto de um arquivo, de uma página ou de um PDF; nos caminhos,
 *   nos commits e no conteúdo de um data: em base64 (uma forma codificada), não.
 */

/**
 * As regras acionadas por uma linha do arquivo `caminho`, sem o valor. A linha é lida como
 * veio e com as formas codificadas trocadas (decodificarFormas).
 * @param {string} caminho
 * @param {string} linha
 * @param {Opcoes} [opcoes]
 */
export function dadosNaLinha(
  caminho,
  linha,
  { publicado = false, semDdd = true, decodificar = true, certificado = false } = {},
) {
  const regras = new Set();
  const decodificada = decodificar ? decodificarFormas(linha) : linha;
  for (const variante of decodificada === linha ? [linha] : [linha, decodificada]) {
    const texto = normalizar(variante);
    for (const regra of contatoNaLinha(caminho, texto)) regras.add(regra);
    const cpf = cpfNoTexto(linha, texto, certificado);
    if (cpf) regras.add(cpf);
    if (semDdd && !caminho.startsWith(FIXTURES)) {
      if (CELULAR_SEM_DDD.test(texto)) regras.add('celular-sem-ddd');
      if (temFixoSemDdd(texto)) regras.add('fixo-sem-ddd');
    }
    if (publicado ? LINK_DE_TELEFONE.test(texto) : temLinkComNumero(texto))
      regras.add('link-de-telefone');
  }
  return [...regras];
}

/**
 * As regras acionadas por cada linha e por cada par de linhas seguidas, para um número
 * quebrado em duas linhas. O par não atravessa uma linha em branco (um parágrafo), nem vale
 * quando a segunda linha começa com dois anos: "Java 21" e "2023 - 2024" juntos têm a forma
 * de um fixo com DDD.
 * Limite conhecido: um fixo cujas metades parecem dois anos, quebrado depois do DDD.
 * @param {string} caminho
 * @param {string[]} linhas
 * @param {Opcoes} [opcoes]
 * @returns {Array<{ indice: number, regra: string }>}
 */
export function dadosNasLinhas(caminho, linhas, opcoes = {}) {
  /** @param {string} linha */
  const regrasDe = (linha) => dadosNaLinha(caminho, linha, opcoes);
  const sozinhas = linhas.map((linha) => (linha.trim() ? regrasDe(linha) : []));
  const achados = sozinhas.flatMap((regras, indice) => regras.map((regra) => ({ indice, regra })));
  if (opcoes.juntar === false) return achados;
  for (let atual = 0; atual + 1 < linhas.length; atual += 1) {
    const seguinte = atual + 1;
    if (!linhas[atual]?.trim() || !linhas[seguinte]?.trim()) continue;
    const [, inicio = '', fim = ''] = ANOS_NO_COMECO.exec(normalizar(linhas[seguinte] ?? '')) ?? [];
    if (ehPeriodo(inicio, fim)) continue;
    const jaAchadas = new Set([...(sozinhas[atual] ?? []), ...(sozinhas[seguinte] ?? [])]);
    for (const regra of regrasDe(`${linhas[atual]} ${linhas[seguinte]}`))
      if (!jaAchadas.has(regra)) achados.push({ indice: atual, regra });
  }
  return achados;
}
