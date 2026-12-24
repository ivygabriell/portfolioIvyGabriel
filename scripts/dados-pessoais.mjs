#!/usr/bin/env node
// Sem telefone nem dado pessoal (CONSTRAINTS.md): o que o site publica não traz telefone,
// CPF, link de telefone, e-mail fora da lista nem foto com localização. Mudar este script
// para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uma exceção (decisão da pessoa em 2026-12-23, issue #166): um celular com o DDD, só no texto
// das páginas de public/curriculo/pt.pdf e en.pdf e da cópia igual deles no dist/. Ele só vale
// em quatro formas (trocarTelefones, em regras-de-dados-pessoais.mjs) e sai do texto antes das
// regras de telefone; as outras leem também o texto inteiro, sem exceção perto dele. Precisa
// ser um número só, somando os dois PDFs e, no histórico, todas as versões do PR e as da base:
// trocar o número depois que ele está na main falha, e é decisão da pessoa. O resto do PDF
// (links, metadados, comentários, formulários, objetos) acusa como antes. O número não está
// escrito em nenhuma regra: a exceção é pelo lugar e pela contagem.
//
// Uso:
//   node scripts/dados-pessoais.mjs                       o dist/ e os arquivos do repositório
//   node scripts/dados-pessoais.mjs historico [--base <ref>]
//                                                         os arquivos e os metadados de cada
//                                                         commit de <ref>..HEAD, inclusive os
//                                                         já apagados (padrão: $BASE_DO_DIFF
//                                                         ou origin/main)
//
// Código 0: nada achado. Código 1: achou. Código 2: não deu para conferir (sem o dist/, uma
// página sem texto, um arquivo que não dá para ler, um PDF citado que falta ou sem o nome,
// base ausente, intervalo vazio ou --base sem historico). A saída diz a regra e o lugar,
// nunca o valor.
//
// O que se lê, com as regras de scripts/regras-de-dados-pessoais.mjs:
// - as páginas e os SVG do dist/: o texto, por bloco como o navegador mostra (colado e com
//   um espaço entre elementos), os atributos (também com os %XX decodificados), os
//   comentários, o CDATA e as instruções de processamento de um XML e os scripts de dados.
//   Os atributos numéricos de um desenho SVG (viewBox, d, points, x, y, width, height,
//   transform) ficam sem as regras do número sem DDD;
// - todo arquivo de texto do repositório e do resto do dist/ (código, estilos, Markdown,
//   .txt, _headers, .well-known), por linha; conteudo/ é o que o site publica, e os outros
//   seguem as regras de alcance de regras-de-dados-pessoais.mjs. Texto em UTF-16, ZIP (DOCX,
//   ODT, PPTX), vídeo e áudio falham, porque a verificação não os lê. Uma imagem embutida
//   (o esquema data: com o tipo image, em qualquer forma) falha, menos o SVG sem base64, que
//   é texto e passa pelas regras. Qualquer outro data: em base64 é decodificado, e o
//   conteúdo que é texto (sem o byte zero) passa pelas regras;
// - o caminho de todo arquivo do repositório, do dist/ (inclusive páginas e SVG), dos PDFs
//   citados e do histórico: a saída mostra o caminho com a parte acusada trocada por ***;
// - todo PDF do repositório e do dist/ (pela extensão ou por um %PDF- no primeiro
//   quilobyte): o texto de cada página (como veio, com as letras espaçadas juntadas e com um
//   espaço entre os itens que o pdfjs-dist entrega, como no HTML), os links e comentários, o
//   índice e os metadados. Também todo texto dos objetos do arquivo, soltos ou num fluxo de
//   objetos: o índice em qualquer nível, as ações encadeadas (/Next), o /PA, o /OpenAction, o
//   /AA e as URIs em UTF-16. Um PDF com JavaScript ou formulário XFA não passa. Sem a extensão
//   .pdf, o que o pdfjs-dist não abre é lido como texto (um texto que fala do formato). Um PDF
//   cifrado, cortado, salvo por cima (revisão incremental, que guarda a versão antiga; o
//   linearizado também cai aqui), com uma página sem texto (só imagem) ou com arquivo anexado
//   não passa. O currículo (public/curriculo/) e todo PDF citado precisam trazer o nome da Ivy
//   no texto: é a prova de que o texto extraído é o que se lê na página;
// - public/ inteiro, também o que o .gitignore esconde: um PDF fora de public/curriculo/ (pela
//   extensão ou pelo conteúdo) ou um link simbólico é acusado (issue #159);
// - os PDFs citados: por um caminho (/curriculo/a.pdf), por um link relativo numa página ou
//   por um endereço do próprio site (a prévia ou o SITE_URL). Cada um precisa existir no
//   dist/, inclusive os que o Vite gera em /assets/;
// - toda imagem do repositório e do dist/, pela localização (localizacao-nas-imagens.mjs),
//   inclusive as fotos sem compressão e as JPEG (DCTDecode) dentro de um PDF;
// - no modo historico, cada arquivo de cada commit do PR, o commit raiz inclusive, em cada
//   caminho em que entrou, inclusive os já apagados; os caminhos; e o autor, o committer
//   (nome e e-mail) e a mensagem de cada commit. E-mail de commit só da lista fechada: o
//   noreply do GitHub (users.noreply.github.com) e o noreply da Anthropic, além do domínio
//   reservado das fixtures (.test), que é o dos repositórios dos testes. No committer vale
//   também o noreply do próprio GitHub, sem usuário, que ele grava nos merges de PR e no
//   "Update branch"; no autor e na mensagem, não;
// - em tests/, no histórico, o texto só como veio, sem decodificar e sem procurar imagem
//   embutida: o histórico deste PR já tem literais de teste assim (decisão da Lead).
// Limites da exceção do telefone:
// - no currículo acusam, e o jeito é reescrever: o número em outra forma (só com dígitos, com o
//   +55 dentro dos parênteses, quebrado em duas linhas) ou com outro dígito perto, separado só
//   por um espaço, um ponto, uma vírgula, um hífen ou uma barra ("2024 (DD) ..."), porque ele
//   pode ser parte de outro dado; e "Tel:" e "WhatsApp:", que têm a forma de um link;
// - o que as regras não acusam em lugar nenhum também passa ao lado do número: um fixo sem o
//   DDD escrito "NNNN NNNN" ou "NNNNNNNN", só o fim de um número ("ou NNNN") e um número de
//   outro país com espaços. A pessoa confere o texto do PDF antes do envio (R-12);
// - no histórico, os segredos (segredos.mjs) acusam um PDF com o texto sem compressão, que os
//   programas comuns não exportam. A caixa da fonte e as larguras das letras, que ficam sem
//   compressão, eles não leem como telefone nesses dois arquivos: um número escrito em pedaços
//   dentro delas passa.
// Um arquivo acima de 50 MB e um link simbólico falham sem ser lidos.
// Limites conhecidos (aceitos pela Lead no PR #88; os do PDF e do XML mudaram no PR #130):
// endereço e texto dentro de imagem; as fontes (com a extensão de fonte), que não são lidas;
// fotos comprimidas de novo (FlateDecode) dentro de um PDF; o texto num fluxo do PDF fora do
// conteúdo da página (a aparência de um carimbo, os metadados XMP que não são os do documento),
// um objeto escondido nos bytes de um fluxo que não é de objetos e o que está fora dos objetos
// (um comentário, bytes antes do %PDF-); um dado escrito como nome no PDF (/URI /mailto:...); o
// /ActualText da página, quando difere do texto desenhado; uma cadeia do PDF sem a marca (BOM)
// em UTF-8, ou em UTF-16 com um traço ou espaço tipográfico; a declaração DOCTYPE de um XML e o
// nome de uma instrução dele; o HTML cru do dist/ (vale o DOM, que é o que o navegador mostra);
// caminhos gerados e ignorados pelo .gitignore (o histórico do CI os pega se forem commitados);
// o nome da branch e o título do PR; forma codificada ou imagem embutida que entrou e saiu em
// tests/ num commit; o modo historico sai com 2 antes do primeiro commit da branch (falha
// fechada: commite antes do check:tarefa); o texto de uma página antiga, num fluxo do PDF que
// nenhuma página usa, que não é lido (por exemplo, num PDF salvo inteiro sem limpar os objetos
// antigos; a regra que compensa: o PDF do currículo é exportado de novo do zero, e não salvo
// por cima); e o que regras-de-dados-pessoais.mjs lista.
//
// O pdfjs-dist e o ExifReader vêm do projeto (a pasta atual), como o jsdom em ler-html.mjs,
// porque o CI roda os verificadores de uma cópia fora do repositório.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { inflateSync } from 'node:zlib';
import { git, mensagem, opcao } from './apoio.mjs';
import { listarArquivos } from './arquivos-do-dist.mjs';
import { COM_TELEFONE, ehPdf, PASTA_DO_REPOSITORIO, pdfsForaDoCurriculo } from './curriculo.mjs';
import { lerHtml, lerXml } from './ler-html.mjs';
import {
  formatoDaImagem,
  localizacaoNaImagem,
  localizacaoNosBlocosExif,
  localizacaoNoXmp,
} from './localizacao-nas-imagens.mjs';
import {
  caminhoParaMostrar,
  dadosNaLinha,
  dadosNasLinhas,
  dadosNoCurriculo,
  decodificar,
  ehRegraDeTelefone,
  FORMAS_DO_TELEFONE,
  juntarLetras,
  mascarar,
  temRotuloDeCpf,
} from './regras-de-dados-pessoais.mjs';
import { ehGerado, emailDaLista } from './regras-do-piso.mjs';

const carregar = createRequire(join(process.cwd(), 'package.json'));
const CURRICULO = `${PASTA_DO_REPOSITORIO}/`;
const TELEFONES_DIFERENTES =
  'telefones diferentes: o currículo aceita um número só, o mesmo no pt.pdf e no en.pdf';
const CONTEUDO = 'conteudo/';
// Acima disso, o arquivo não é lido: um PDF ou uma imagem desse tamanho não é do site.
const MAXIMO_POR_ARQUIVO = 50 * 1024 * 1024;
// Os fluxos de objetos de um PDF, descomprimidos, somados: acima disso, o PDF falha.
const MAXIMO_DE_OBJETOS = 50 * 1024 * 1024;
// Um caminho local que termina em .pdf: começa com "/", sem esquema nem domínio antes.
const PDF_CITADO = /(?<![0-9A-Za-z_:/.-])\/[0-9A-Za-z_\-./%]*\.pdf(?![0-9A-Za-z])/gi;
// Um endereço absoluto que termina em .pdf; vale quando é do próprio site.
const PDF_POR_ENDERECO = /https?:\/\/[0-9A-Za-z_\-.:@]+\/[0-9A-Za-z_\-./%]*\.pdf(?![0-9A-Za-z])/gi;
// Um valor de atributo que aponta para um PDF, com ou sem ?consulta e #trecho.
const ATRIBUTO_COM_PDF = /^[^\s<>"']+\.pdf(?:[?#][^\s<>"']*)?$/i;
// O endereço da prévia (scripts/ambiente.mjs) e o SITE_URL, quando há: um PDF citado por um
// endereço deles é do site.
const SITE_DA_PREVIA = 'https://previa.test';
// Os elementos que quebram a linha no navegador, e alguns que costumam ficar sozinhos na
// linha (label, output).
const BLOCOS = new Set(
  (
    'address article aside blockquote body br caption dd details dialog div dl dt fieldset ' +
    'figcaption figure footer form h1 h2 h3 h4 h5 h6 head header hgroup hr html label legend ' +
    'li main menu nav ol option output p pre search section summary table tbody td tfoot th ' +
    'thead title tr ul'
  ).split(' '),
);
// Os atributos com os números de um desenho SVG: ficam sem as regras do número sem DDD.
const ATRIBUTOS_NUMERICOS = new Set([
  'viewbox',
  'd',
  'points',
  'x',
  'y',
  'width',
  'height',
  'transform',
]);

class Falha extends Error {}
// O pdfjs-dist não abriu o arquivo: não é um PDF, ou está quebrado.
class NaoAbre extends Falha {}

/**
 * - citados: o caminho no site de cada PDF citado, e onde foi citado.
 * - comNome: para cada PDF lido, se o texto traz o nome da Ivy.
 * - telefones: cada telefone aceito no texto de um currículo, e os PDFs em que está.
 * - ocultos: cada caminho com dado pessoal no nome, e como a saída o mostra (mascarado).
 * @typedef {{ local: string, regra: string }} Achado
 * @typedef {{
 *   achados: Achado[], falhas: string[], origens: Set<string>,
 *   citados: Map<string, string>, comNome: Map<string, boolean>, ocultos: Map<string, string>,
 *   telefones: Map<string, Set<string>>,
 *   paginas: number, pdfs: number, imagens: number, textos: number,
 * }} Resultado
 */

/** @returns {Resultado} */
function novoResultado() {
  return {
    achados: [],
    falhas: [],
    origens: origensDoSite(),
    citados: new Map(),
    comNome: new Map(),
    ocultos: new Map(),
    telefones: new Map(),
    paginas: 0,
    pdfs: 0,
    imagens: 0,
    textos: 0,
  };
}

/**
 * Textos que o site publica: atributos, comentários, metadados.
 * @param {Resultado} resultado
 * @param {string} local
 * @param {string} caminho
 * @param {string[]} textos
 * @param {{ semDdd?: boolean, certificado?: boolean, endereco?: boolean }} [opcoes]
 *   certificado: a exceção do link de certificado vale (padrão: sim; não, com o rótulo de um
 *   CPF no bloco de um atributo); endereco: cada texto é um endereço (um atributo, a URI de
 *   um link), e o link de certificado precisa ser ele todo.
 */
function conferirTextos(
  resultado,
  local,
  caminho,
  textos,
  { semDdd = true, certificado = true, endereco = false } = {},
) {
  for (const texto of textos)
    for (const linha of texto.split('\n'))
      for (const regra of dadosNaLinha(caminho, linha, {
        publicado: true,
        semDdd,
        certificado,
        endereco,
      }))
        resultado.achados.push({ local, regra });
}

/** As origens do próprio site: a da prévia e a do SITE_URL. */
function origensDoSite() {
  const origens = new Set([SITE_DA_PREVIA]);
  const site = process.env.SITE_URL;
  if (site) {
    if (!URL.canParse(site)) throw new Falha(`SITE_URL inválido: "${site}".`);
    origens.add(new URL(site).origin);
  }
  return origens;
}

/**
 * Guarda o caminho no site de um PDF citado, se o endereço for do próprio site.
 * @param {Resultado} resultado
 * @param {string} onde
 * @param {string} endereco
 * @param {string} [base] O endereço da página, para os links relativos.
 */
function guardarCitado(resultado, onde, endereco, base = SITE_DA_PREVIA) {
  if (!URL.canParse(endereco, base)) return;
  const url = new URL(endereco, base);
  if (!resultado.origens.has(url.origin)) return;
  if (!resultado.citados.has(url.pathname)) resultado.citados.set(url.pathname, onde);
}

/**
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {string} texto
 */
function guardarCitados(resultado, caminho, texto) {
  for (const [citado] of texto.matchAll(PDF_CITADO)) guardarCitado(resultado, caminho, citado);
  for (const [citado] of texto.matchAll(PDF_POR_ENDERECO))
    guardarCitado(resultado, caminho, citado);
}

/**
 * As linhas do texto como o navegador as mostra, os atributos com o bloco em que estão e os
 * outros textos: comentários, instruções de processamento e o conteúdo dos scripts. O
 * <template> entra também. As linhas vêm duas vezes: coladas, como o navegador junta o texto de
 * elementos vizinhos (<span>A</span><span>B</span> é "AB"), e com um espaço em cada fronteira
 * de elemento ("A B"), para um número logo depois de uma palavra não passar.
 * @param {Document} documento
 */
function lerDocumento(documento) {
  const coladas = [''];
  const separadas = [''];
  /** @type {string[]} */
  const outros = [];
  /** @type {string[]} */
  const atributos = [];
  /** @type {Array<{ valores: string[], numerico: boolean, bloco: number }>} */
  const atributosDosBlocos = [];
  const quebrar = () => {
    for (const linhas of [coladas, separadas]) if (linhas.at(-1) !== '') linhas.push('');
  };
  /** @param {string} texto */
  const juntar = (texto) => {
    coladas[coladas.length - 1] += texto;
    separadas[separadas.length - 1] += texto;
  };
  /** @param {Node} no */
  const visitar = (no) => {
    for (const filho of no.childNodes) {
      // Num XML, o CDATA é texto, e o navegador o mostra junto do texto vizinho.
      if (filho.nodeType === filho.TEXT_NODE || filho.nodeType === filho.CDATA_SECTION_NODE) {
        const pai = filho.parentNode?.nodeName.toLowerCase();
        const texto = /** @type {Text} */ (filho).data;
        if (pai === 'script' || pai === 'style') outros.push(texto);
        else juntar(texto);
      } else if (
        filho.nodeType === filho.COMMENT_NODE ||
        filho.nodeType === filho.PROCESSING_INSTRUCTION_NODE
      ) {
        outros.push(/** @type {Comment | ProcessingInstruction} */ (filho).data);
      } else if (filho.nodeType === filho.ELEMENT_NODE) {
        const elemento = /** @type {Element} */ (filho);
        const fronteira = BLOCOS.has(elemento.localName)
          ? quebrar
          : () => (separadas[separadas.length - 1] += ' ');
        fronteira();
        // Os atributos vão com o bloco em que o elemento está (o dele, se for um bloco), para
        // o rótulo de um CPF no texto do bloco valer para eles. O navegador tira o tab e a
        // quebra de linha de um endereço: o valor também é lido sem eles.
        for (const { localName, value } of elemento.attributes) {
          atributosDosBlocos.push({
            valores: comoEndereco([value, decodificar(value)]),
            numerico: ATRIBUTOS_NUMERICOS.has(localName.toLowerCase()),
            bloco: separadas.length - 1,
          });
          atributos.push(value.trim());
        }
        visitar(
          elemento.localName === 'template' && 'content' in elemento
            ? /** @type {HTMLTemplateElement} */ (elemento).content
            : elemento,
        );
        fronteira();
      }
    }
  };
  visitar(documento);
  /** @param {string[]} linhas */
  const limpar = (linhas) => linhas.map((linha) => linha.replace(/\s+/g, ' ').trim());
  return {
    coladas: limpar(coladas),
    separadas: limpar(separadas),
    outros,
    atributos,
    atributosDosBlocos,
  };
}

/**
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {'html' | 'xml'} formato
 */
function conferirMarcacao(resultado, caminho, formato) {
  const texto = readFileSync(caminho, 'utf8');
  guardarCitados(resultado, caminho, texto);
  conferirImagensEmbutidas(resultado, caminho, texto);
  let documento;
  try {
    documento = formato === 'html' ? lerHtml(texto) : lerXml(texto);
  } catch (erro) {
    resultado.falhas.push(`${caminho}: não deu para ler (${mensagem(erro)})`);
    return;
  }
  const { coladas, separadas, outros, atributos, atributosDosBlocos } = lerDocumento(documento);
  const pagina = `${SITE_DA_PREVIA}/${caminho.slice('dist/'.length)}`;
  for (const atributo of atributos)
    if (ATRIBUTO_COM_PDF.test(atributo)) guardarCitado(resultado, caminho, atributo, pagina);
  if (formato === 'html' && coladas.every((linha) => linha === '')) {
    resultado.falhas.push(`${caminho}: página sem texto`);
    return;
  }
  // Cada linha é um bloco: um par de blocos não forma um número.
  for (const linhas of [coladas, separadas])
    for (const { regra } of dadosNasLinhas(caminho, linhas, {
      publicado: true,
      juntar: false,
      certificado: true,
    }))
      resultado.achados.push({ local: caminho, regra });
  conferirTextos(resultado, caminho, caminho, outros);
  // O rótulo de um CPF no texto do bloco desliga a exceção do link de certificado para os
  // atributos dos elementos dele; conferido uma vez por bloco.
  const comRotulo = separadas.map((linha) => temRotuloDeCpf(linha));
  for (const { valores, numerico, bloco } of atributosDosBlocos)
    conferirTextos(resultado, caminho, caminho, valores, {
      semDdd: !numerico,
      certificado: !comRotulo[bloco],
      endereco: true,
    });
}

/**
 * Se o texto das páginas deste PDF pode trazer o telefone: o pt.pdf e o en.pdf do currículo e,
 * no dist/, só a cópia igual a um deles.
 * @param {string} caminho
 * @param {Buffer} bytes
 */
function aceitaTelefone(caminho, bytes) {
  if (COM_TELEFONE.includes(caminho)) return true;
  const original = caminho.replace(/^dist\//, 'public/');
  return (
    COM_TELEFONE.includes(original) &&
    lstatSync(original, { throwIfNoEntry: false })?.isFile() === true &&
    readFileSync(original).equals(bytes)
  );
}

/**
 * Os telefones aceitos precisam ser um só, somando todos os currículos lidos (e, no histórico,
 * todas as versões do PR e as da base).
 * @param {Resultado} resultado
 */
function conferirUmTelefoneSo(resultado) {
  if (resultado.telefones.size < 2) return;
  for (const caminhos of resultado.telefones.values())
    for (const local of caminhos) resultado.achados.push({ local, regra: TELEFONES_DIFERENTES });
}

/**
 * Um PDF salvo por cima (revisão incremental) guarda a versão antiga no arquivo, e os
 * leitores mostram só a nova: mais de um fim (%%EOF ou startxref), ou um /Prev com a posição
 * da tabela anterior. O /Prev do índice aponta para um objeto ("/Prev 12 0 R") e não conta.
 * Um PDF otimizado para a web (linearizado) também tem dois fins e falha.
 * @param {Buffer} bytes
 */
function salvoPorCima(bytes) {
  const texto = bytes.toString('latin1');
  /** @param {string} marca */
  const quantos = (marca) => texto.split(marca).length - 1;
  return (
    quantos('%%EOF') > 1 ||
    quantos('startxref') > 1 ||
    /\/Prev\s+[0-9]+(?![0-9]|\s+[0-9]+\s+R)/.test(texto)
  );
}

/**
 * As fotos JPEG guardadas como estão dentro do PDF (/DCTDecode): os bytes entre "stream" e
 * "endstream" do objeto. Uma foto comprimida de novo (/FlateDecode) não começa com o JPEG e
 * fica de fora (limite conhecido).
 * @param {Buffer} bytes
 */
function jpegsDoPdf(bytes) {
  const texto = bytes.toString('latin1');
  /** @type {Buffer[]} */
  const jpegs = [];
  for (const achado of texto.matchAll(/\/DCTDecode\b/g)) {
    let inicio = texto.indexOf('stream', achado.index);
    const fim = texto.indexOf('endstream', inicio);
    if (inicio < 0 || fim < 0) continue;
    inicio += 'stream'.length;
    if (texto[inicio] === '\r') inicio += 1;
    if (texto[inicio] === '\n') inicio += 1;
    const jpeg = bytes.subarray(inicio, fim);
    let tamanho = jpeg.length;
    while (tamanho > 0 && (jpeg[tamanho - 1] === 0x0a || jpeg[tamanho - 1] === 0x0d)) tamanho -= 1;
    if (jpeg[0] === 0xff && jpeg[1] === 0xd8) jpegs.push(jpeg.subarray(0, tamanho));
  }
  return jpegs;
}

/**
 * O pdfjs-dist avisa no console, ao ser carregado, que não achou o @napi-rs/canvas, que só
 * serve para desenhar. Esses avisos ficam fora da saída.
 * @returns {Promise<typeof import('pdfjs-dist')>}
 */
async function carregarPdfjs() {
  const avisar = console.warn;
  console.warn = () => {};
  try {
    return await import(pathToFileURL(carregar.resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
  } finally {
    console.warn = avisar;
  }
}
/** @type {Promise<typeof import('pdfjs-dist')> | null} */
let pdfjs = null;

/**
 * Os valores de um endereço como o navegador os lê: como vieram e, quando têm tab ou
 * quebra de linha, também sem eles (o navegador os tira de um endereço).
 * @param {string[]} valores
 */
function comoEndereco(valores) {
  return valores.flatMap((valor) =>
    /[\t\n\r]/.test(valor) ? [valor, valor.replace(/[\t\n\r]/g, '')] : [valor],
  );
}

/**
 * Os endereços (url e unsafeUrl, do pdf.js) de um valor, de um objeto ou de uma lista, até
 * alguns níveis: os links das anotações e dos itens do índice de um PDF.
 * @param {unknown} valor
 * @param {number} [nivel]
 * @returns {string[]}
 */
function enderecosDe(valor, nivel = 0) {
  if (nivel > 8 || valor === null || typeof valor !== 'object' || ArrayBuffer.isView(valor))
    return [];
  const objeto = /** @type {Record<string, unknown>} */ (valor);
  const proprios = [objeto['url'], objeto['unsafeUrl']].filter(
    (endereco) => typeof endereco === 'string',
  );
  const itens = valor instanceof Map ? [...valor.values()] : Object.values(valor);
  return [
    ...comoEndereco(proprios.flatMap((endereco) => [endereco, decodificar(endereco)])),
    ...itens.flatMap((item) => enderecosDe(item, nivel + 1)),
  ];
}

/**
 * Os textos de um valor, de um objeto ou de uma lista, até alguns níveis.
 * @param {unknown} valor
 * @param {number} [nivel]
 * @returns {string[]}
 */
function textosDe(valor, nivel = 0) {
  if (typeof valor === 'string') return [valor, decodificar(valor)];
  if (nivel > 8 || valor === null || typeof valor !== 'object' || ArrayBuffer.isView(valor))
    return [];
  const itens = valor instanceof Map ? [...valor.values()] : Object.values(valor);
  return itens.flatMap((item) => textosDe(item, nivel + 1));
}

// Uma peça da sintaxe de um PDF (ISO 32000-1, 7.2 e 7.3): um comentário, o começo ou o fim
// de um dicionário, uma cadeia em hexadecimal, um nome, o começo de uma cadeia entre
// parênteses ou uma palavra. O que sobra (espaços, colchetes) não importa aqui.
const PECA_DO_PDF =
  /%[^\r\n]*|<<|>>|<[^>]*>?|\/[^\0\t\n\f\r ()<>[\]{}/%]*|\(|[^\0\t\n\f\r ()<>[\]{}/%]+/g;
const ESCAPES_DO_PDF = new Map([
  ['n', '\n'],
  ['r', '\r'],
  ['t', '\t'],
  ['b', '\b'],
  ['f', '\f'],
]);
// Os textos soltos (o título de um item do índice e os campos comuns das informações), em que
// o link de certificado pode vir no meio de uma frase. Qualquer outro, como o /Creator ou um
// texto alternativo, é lido como um endereço, e um link assim acusa.
const CHAVES_DE_TEXTO = new Set(['Title', 'Author', 'Subject', 'Keywords']);
// Um arquivo dentro do PDF, esteja onde estiver: o getAttachments só vê os do catálogo.
const NOMES_DE_ANEXO = ['EF', 'EmbeddedFile', 'AdditionalStreams'];

/**
 * As cadeias de texto e os nomes de um trecho de PDF, em uma passada e sem seguir
 * referências: um índice fundo ou uma cadeia /Next que volta ao começo custam o tamanho do
 * arquivo. Os bytes dos fluxos ficam de fora, e cada fluxo de objetos é devolvido à parte.
 * Uma estrutura que não fecha falha, porque esconderia o que vem depois.
 * @param {string} trecho Os bytes em latin1.
 */
function lerObjetosDoPdf(trecho) {
  /** @type {Array<{ chave: string, bytes: string }>} */
  const cadeias = [];
  const nomes = new Set();
  /** @type {Array<{ nomes: Set<string>, inicio: number, fim: number }>} */
  const fluxosDeObjetos = [];
  // Os nomes do último dicionário de fora: o de um fluxo vem logo antes da palavra "stream".
  let doDicionario = new Set();
  let nivel = 0;
  let chave = '';
  const pecas = new RegExp(PECA_DO_PDF);
  for (let achado = pecas.exec(trecho); achado; achado = pecas.exec(trecho)) {
    const peca = achado[0];
    let nome = '';
    if (peca === '<<') {
      if (nivel === 0) doDicionario = new Set();
      nivel += 1;
    } else if (peca === '>>') {
      nivel -= 1;
    } else if (peca === '(') {
      const fim = fimDaCadeia(trecho, pecas.lastIndex);
      cadeias.push({ chave, bytes: semEscapes(trecho.slice(pecas.lastIndex, fim)) });
      pecas.lastIndex = fim + 1;
    } else if (peca.startsWith('<')) {
      if (!peca.endsWith('>')) throw new Falha('PDF com um texto que não fecha');
      const hexa = peca.replace(/[^0-9A-Fa-f]/g, '');
      const bytes = Buffer.from(hexa.length % 2 ? `${hexa}0` : hexa, 'hex').toString('latin1');
      cadeias.push({ chave, bytes });
    } else if (peca.startsWith('/')) {
      nome = peca
        .slice(1)
        .replace(/#([0-9A-Fa-f]{2})/g, (_, hexa) => String.fromCharCode(Number.parseInt(hexa, 16)));
      nomes.add(nome);
      if (nivel > 0) doDicionario.add(nome);
    } else if (peca === 'stream' && nivel === 0) {
      const inicio = pecas.lastIndex;
      const fim = trecho.indexOf('endstream', inicio);
      if (fim < 0) throw new Falha('PDF com um fluxo que não fecha');
      // Sem o /Type, o /N e o /First também dizem que é um fluxo de objetos.
      if (doDicionario.has('ObjStm') || (doDicionario.has('N') && doDicionario.has('First')))
        fluxosDeObjetos.push({ nomes: doDicionario, inicio, fim });
      pecas.lastIndex = fim + 'endstream'.length;
    }
    // Um ">>" a mais já esconderia o "stream" seguinte, que só vale fora de um dicionário.
    if (nivel < 0) break;
    chave = nome;
  }
  if (nivel !== 0) throw new Falha('PDF com um dicionário que não fecha');
  return { cadeias, nomes, fluxosDeObjetos };
}

/**
 * Onde fecha uma cadeia entre parênteses, que pode ter outros parênteses dentro, em pares.
 * @param {string} trecho
 * @param {number} inicio
 */
function fimDaCadeia(trecho, inicio) {
  const marcas = /\\[\s\S]|[()]/g;
  marcas.lastIndex = inicio;
  let abertos = 1;
  for (let marca = marcas.exec(trecho); marca; marca = marcas.exec(trecho)) {
    if (marca[0] === '(') abertos += 1;
    else if (marca[0] === ')') abertos -= 1;
    if (abertos === 0) return marca.index;
  }
  throw new Falha('PDF com um texto que não fecha');
}

/** @param {string} cadeia */
function semEscapes(cadeia) {
  return cadeia.replace(/\\(?:([0-7]{1,3})|(\r\n|[\r\n])|([\s\S]))/g, (_, octal, quebra, letra) => {
    if (octal) return String.fromCharCode(Number.parseInt(octal, 8) & 255);
    return quebra ? '' : (ESCAPES_DO_PDF.get(letra) ?? letra);
  });
}

// Os traços e o sinal de menos do PDFDocEncoding (ISO 32000-1, D.2), que podem separar as
// metades de um telefone. O resto das letras e dos números é igual ao latin1.
const TRACOS_DO_PDF = new Map([
  ['\x84', '\u2014'],
  ['\x85', '\u2013'],
  ['\x8a', '\u2212'],
]);

/**
 * Uma cadeia de texto de um PDF: em UTF-16 ou UTF-8, com a marca (BOM), ou no
 * PDFDocEncoding. Vem de duas formas: sem as marcas de idioma (entre dois ESC), como os
 * leitores a mostram, e inteira, mas sem os bytes zero de um UTF-16 sem a marca.
 * @param {string} bytes Os bytes em latin1.
 */
function textosDaCadeia(bytes) {
  const marca = [
    ['\xfe\xff', 'utf-16be'],
    ['\xff\xfe', 'utf-16le'],
    ['\xef\xbb\xbf', 'utf-8'],
  ].find(([bom = '']) => bytes.startsWith(bom));
  const texto = marca
    ? new TextDecoder(marca[1]).decode(Buffer.from(bytes, 'latin1'))
    : bytes.replace(/[\x84\x85\x8a]/g, (byte) => TRACOS_DO_PDF.get(byte) ?? byte);
  const semIdioma = texto.split('\x1b').filter((_, i) => i % 2 === 0);
  return [semIdioma.join(''), texto.replaceAll('\0', '')];
}

/**
 * O conteúdo de um fluxo de objetos, sem compressão ou com o FlateDecode simples, que é como
 * os programas o gravam. Ele começa pelos números e pelas posições dos objetos: se não
 * começa, a leitura não o abriu até o fim (um filtro repetido ou escrito em outro objeto).
 * @param {Buffer} bytes
 * @param {Set<string>} nomes Os nomes do dicionário do fluxo.
 * @param {number} maximo
 */
function abrirFluxoDeObjetos(bytes, nomes, maximo) {
  const filtros = [...nomes].filter((nome) => /Decode$/.test(nome));
  if (nomes.has('DecodeParms') || filtros.some((filtro) => filtro !== 'FlateDecode'))
    throw new Falha('fluxo de objetos com um filtro que a verificação não lê; exporte de novo');
  // Depois de "stream" vem uma quebra de linha: CR LF ou LF.
  const dados = bytes.subarray(bytes[0] === 0x0d ? 2 : 1);
  let objetos = dados;
  try {
    if (filtros.length > 0) objetos = inflateSync(dados, { maxOutputLength: maximo });
  } catch (erro) {
    if (/** @type {{ code?: string }} */ (erro).code === 'ERR_BUFFER_TOO_LARGE')
      throw new Falha('fluxo de objetos grande demais; a verificação não lê');
    throw new Falha(`fluxo de objetos que não dá para ler (${mensagem(erro)})`);
  }
  if (!/^\s*[0-9]+\s+[0-9]+\s/.test(objetos.toString('latin1', 0, 200)))
    throw new Falha('fluxo de objetos que não dá para ler; exporte de novo');
  return objetos;
}

/**
 * Todo texto dos objetos de um PDF, na página ou não: o índice em qualquer nível, cada ação
 * (também no /Next, no /PA, no /AA e no /OpenAction) e as URIs em UTF-16, que o pdfjs-dist
 * não entrega. Um script falha: o texto que ele mostra só existe quando roda. Um formulário
 * XFA também falha, e um arquivo dentro do PDF é acusado.
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {Buffer} bytes
 */
function conferirObjetosDoPdf(resultado, caminho, bytes) {
  const corpo = bytes.subarray(bytes.indexOf('%PDF-'));
  const doArquivo = lerObjetosDoPdf(corpo.toString('latin1'));
  const partes = [doArquivo];
  let restante = MAXIMO_DE_OBJETOS;
  for (const { nomes, inicio, fim } of doArquivo.fluxosDeObjetos) {
    const objetos = abrirFluxoDeObjetos(corpo.subarray(inicio, fim), nomes, restante);
    // Pelo menos 1, o menor limite que o inflateSync aceita.
    restante = Math.max(1, restante - objetos.length);
    partes.push(lerObjetosDoPdf(objetos.toString('latin1')));
  }
  const local = `${caminho} (objetos)`;
  const textos = new Set();
  const enderecos = new Set();
  for (const { cadeias } of partes)
    for (const { chave, bytes: cadeia } of cadeias)
      for (const texto of textosDaCadeia(cadeia))
        (CHAVES_DE_TEXTO.has(chave) ? textos : enderecos).add(texto);
  const lidos = (/** @type {Set<string>} */ valores) =>
    comoEndereco([...valores].flatMap((valor) => [valor, decodificar(valor)]));
  conferirTextos(resultado, local, caminho, lidos(textos));
  conferirTextos(resultado, local, caminho, lidos(enderecos), { endereco: true });
  /** @param {string[]} procurados */
  const tem = (...procurados) =>
    partes.some(({ nomes }) => procurados.some((nome) => nomes.has(nome)));
  if (tem(...NOMES_DE_ANEXO)) resultado.achados.push({ local: caminho, regra: 'arquivo anexado' });
  if (tem('JS', 'JavaScript'))
    throw new Falha('JavaScript, que a verificação não lê; exporte sem scripts');
  if (tem('XFA')) throw new Falha('formulário XFA, que a verificação não lê; exporte sem ele');
}

/** @param {string} texto */
function semAcentosNemEspacos(texto) {
  return texto
    .normalize('NFKD')
    .replace(/[^A-Za-z]/g, '')
    .toLowerCase();
}

/**
 * O texto da página, por linha, como o pdfjs-dist o extrai: com os itens colados, como ele
 * os entrega, e com um espaço entre eles, como o HTML e o SVG. Cada pedaço desenhado à parte
 * é um item, e um rótulo encostado no número ("(DD) 9NNNN-NNNNTelefone") só se separa assim.
 * @param {import('pdfjs-dist').PDFPageProxy} pagina
 */
async function linhasDaPagina(pagina) {
  const coladas = [''];
  const separadas = [''];
  for (const item of (await pagina.getTextContent()).items) {
    if (!('str' in item)) continue;
    coladas[coladas.length - 1] += item.str;
    separadas[separadas.length - 1] += ` ${item.str}`;
    if (item.hasEOL) {
      coladas.push('');
      separadas.push('');
    }
  }
  return { coladas, separadas };
}

/**
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {Buffer} bytes
 */
async function conferirPdf(resultado, caminho, bytes) {
  if (!ehPdf(bytes)) throw new Falha('não é um PDF');
  if (salvoPorCima(bytes)) throw new Falha('PDF salvo por cima: exporte de novo');
  pdfjs ??= carregarPdfjs();
  const { getDocument, AnnotationType } = await pdfjs;
  const tarefa = getDocument({
    data: new Uint8Array(bytes),
    verbosity: 0,
    stopAtErrors: true,
    disableFontFace: true,
    useSystemFonts: false,
  });
  let documento;
  try {
    documento = await tarefa.promise;
  } catch (erro) {
    if (erro instanceof Error && erro.name === 'PasswordException')
      throw new Falha('cifrado, com senha; a verificação só lê PDF sem cifra');
    throw new NaoAbre(`não deu para ler (${mensagem(erro)})`);
  }
  try {
    const { info, metadata } = await documento.getMetadata();
    if (/** @type {{ EncryptFilterName?: unknown }} */ (info).EncryptFilterName)
      throw new Falha('cifrado; a verificação só lê PDF sem cifra');
    if ((await documento.getAttachments()) !== null)
      resultado.achados.push({ local: caminho, regra: 'arquivo anexado' });

    let texto = '';
    /** @type {Set<string> | undefined} */
    const telefones = aceitaTelefone(caminho, bytes) ? new Set() : undefined;
    for (let numero = 1; numero <= documento.numPages; numero += 1) {
      const pagina = await documento.getPage(numero);
      const { coladas: linhas, separadas } = await linhasDaPagina(pagina);
      if (linhas.every((linha) => linha.trim() === ''))
        throw new Falha(`página ${numero} sem texto; um PDF só de imagem não dá para conferir`);
      texto += linhas.join('');
      const local = `${caminho} (página ${numero})`;
      // Com espaço entre as letras, o texto vem "T e l e f o n e": confere também juntado.
      const versoes = new Map();
      for (const versao of [linhas, linhas.map(juntarLetras), separadas])
        versoes.set(versao.join('\n'), versao);
      const opcoes = { publicado: true, certificado: true };
      for (const versao of versoes.values())
        for (const { regra } of telefones
          ? dadosNoCurriculo(caminho, versao, telefones, {
              ...opcoes,
              separada: versao === separadas,
            })
          : dadosNasLinhas(caminho, versao, opcoes))
          resultado.achados.push({
            local,
            regra:
              telefones && ehRegraDeTelefone(regra)
                ? `${regra} (no currículo, o número só vale como ${FORMAS_DO_TELEFONE})`
                : regra,
          });
      const anotacoes = await pagina.getAnnotations();
      if (anotacoes.some((anotacao) => anotacao.annotationType === AnnotationType.FILEATTACHMENT))
        resultado.achados.push({ local: caminho, regra: 'arquivo anexado' });
      // Cada texto de uma anotação (a URI de um link, o conteúdo) é lido como um endereço:
      // o link de certificado precisa ser ele todo.
      conferirTextos(resultado, local, caminho, textosDe(anotacoes), { endereco: true });
      conferirTextos(resultado, local, caminho, enderecosDe(anotacoes), { endereco: true });
    }

    for (const telefone of telefones ?? [])
      resultado.telefones.set(
        telefone,
        (resultado.telefones.get(telefone) ?? new Set()).add(caminho),
      );

    const xmp = metadata?.getRaw() ?? '';
    const local = `${caminho} (metadados)`;
    conferirTextos(resultado, local, caminho, [...textosDe(info), xmp]);
    // Antes do getOutline, que estoura a pilha e falha num índice de milhares de níveis: o
    // dado é acusado mesmo assim.
    conferirObjetosDoPdf(resultado, caminho, bytes);
    const indice = await documento.getOutline();
    conferirTextos(resultado, local, caminho, textosDe(indice));
    // O link de um item do índice é um endereço: o link de certificado precisa ser ele todo.
    conferirTextos(resultado, local, caminho, enderecosDe(indice), { endereco: true });
    if (localizacaoNoXmp(xmp) || localizacaoNosBlocosExif(bytes))
      resultado.achados.push({ local: caminho, regra: 'localização' });
    jpegsDoPdf(bytes).forEach((jpeg, i) => {
      if (localizacaoNaImagem(jpeg, 'jpeg'))
        resultado.achados.push({ local: `${caminho} (imagem ${i + 1})`, regra: 'localização' });
    });
    const comNome = semAcentosNemEspacos(texto).includes('ivygabriel');
    resultado.comNome.set(caminho, comNome);
    if (caminho.startsWith(CURRICULO) && !comNome)
      throw new Falha('sem o nome da Ivy Gabriel no texto; o texto extraído pode estar errado');
  } finally {
    await tarefa.destroy();
  }
}

// Começos de arquivo que a verificação reconhece e não lê. As fontes, só com a extensão de
// fonte, passam sem ser lidas (limite conhecido); o resto falha, para nada passar sem ser
// lido.
const EXTENSOES_DE_FONTE = new Set(['.ttf', '.otf', '.woff', '.woff2']);
const FONTES = ['wOF2', 'wOFF', 'OTTO', 'true', '\0\x01\0\0'];
const NAO_LIDOS = [
  { comeca: ['PK\x03\x04', 'PK\x05\x06'], formato: 'ZIP, DOCX, ODT ou PPTX' },
  { comeca: ['\x1aE\xdf\xa3', 'OggS', 'ID3', 'RIFF', 'FLV', 'fLaC'], formato: 'vídeo ou áudio' },
];
// Uma imagem embutida: o esquema data: com o tipo image, e os parâmetros até a vírgula.
const IMAGEM_EMBUTIDA = /data:image\/([^\s,;]*)([^,]{0,200})/gi;
// Qualquer data: em base64 (o tipo e os parâmetros até a vírgula) e o conteúdo, também com
// os %XX do base64 (%2B, %2F, %3D) e na forma base64url.
const DATA_EM_BASE64 =
  /data:[^\s,;"'<>()]{0,100}(?:;[^\s,;"'<>()]{0,100}){0,10};base64,([A-Za-z0-9+/_%=-]+)/gi;

/**
 * Por que a verificação não lê o arquivo como texto, ou null se ela lê. "fonte" não é lida
 * nem falha.
 * @param {string} caminho
 * @param {Buffer} bytes
 */
function motivoParaNaoLer(caminho, bytes) {
  const inicio = bytes.toString('latin1', 0, 16);
  if (
    EXTENSOES_DE_FONTE.has(extname(caminho).toLowerCase()) &&
    FONTES.some((marca) => inicio.startsWith(marca))
  )
    return 'fonte';
  for (const { comeca, formato } of NAO_LIDOS)
    if (comeca.some((marca) => inicio.startsWith(marca)))
      return `formato que a verificação não lê (${formato})`;
  if (inicio.slice(4, 8) === 'ftyp')
    return 'formato que a verificação não lê (vídeo ou outro ftyp que não é imagem)';
  if (inicio.startsWith('\xff\xfe') || inicio.startsWith('\xfe\xff'))
    return 'codificação não lida (UTF-16); salve em UTF-8';
  if (bytes.subarray(0, 8192).includes(0))
    return 'codificação não lida (UTF-16 ou binário); salve em UTF-8';
  return null;
}

/**
 * Uma imagem embutida num texto (o esquema data: com o tipo image) falha: a verificação não a decodifica em
 * todas as formas. Só o SVG sem base64 passa, porque é texto, e as regras o leem com os %XX
 * decodificados.
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {string} texto
 */
function conferirImagensEmbutidas(resultado, caminho, texto) {
  for (const achado of texto.matchAll(IMAGEM_EMBUTIDA)) {
    const [, tipo = '', parametros = ''] = achado;
    if (tipo.toLowerCase() === 'svg+xml' && !/base64/i.test(parametros)) continue;
    const linha = texto.slice(0, achado.index).split('\n').length;
    resultado.falhas.push(`${caminho}:${linha}: imagem embutida: use um arquivo`);
  }
}

/**
 * O conteúdo de cada data: em base64 de um texto, decodificado e conferido pelas mesmas
 * regras, quando ele é texto (sem o byte zero, que um binário como uma fonte traz). A
 * imagem embutida já falha em conferirImagensEmbutidas.
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {string} texto
 * @param {boolean} publicado
 */
function conferirDadosEmBase64(resultado, caminho, texto, publicado) {
  if (!/base64/i.test(texto)) return;
  for (const achado of texto.matchAll(DATA_EM_BASE64)) {
    const conteudo = Buffer.from(decodificar(achado[1] ?? ''), 'base64');
    if (conteudo.length === 0 || conteudo.subarray(0, 8192).includes(0)) continue;
    const linha = texto.slice(0, achado.index).split('\n').length;
    for (const { regra } of dadosNasLinhas(caminho, conteudo.toString('utf8').split('\n'), {
      publicado,
    }))
      resultado.achados.push({ local: `${caminho}:${linha} (data: em base64)`, regra });
  }
}

/**
 * Um PDF, uma imagem ou um arquivo de texto. O texto de conteudo/ é o que o site publica;
 * o dos outros arquivos segue as regras de alcance de regras-de-dados-pessoais.mjs.
 * Com soComoVeio, o texto não é decodificado nem procurado por imagens embutidas: é o caso
 * de tests/ no histórico, que já tem literais de teste assim (decisão da Lead no PR #88).
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {Buffer} bytes
 * @param {{ soComoVeio?: boolean }} [opcoes]
 */
async function conferirArquivo(resultado, caminho, bytes, { soComoVeio = false } = {}) {
  try {
    if (bytes.length > MAXIMO_POR_ARQUIVO)
      throw new Falha('grande demais (mais de 50 MB); a verificação não lê');
    if (extname(caminho).toLowerCase() === '.pdf') {
      resultado.pdfs += 1;
      await conferirPdf(resultado, caminho, bytes);
      return;
    }
    // Sem a extensão, um %PDF- no primeiro quilobyte faz o arquivo ser lido como PDF. Se o
    // pdfjs-dist não o abre, é um texto que fala de PDF (ou um PDF quebrado sem a extensão)
    // e é lido como texto: o binário de um PDF quebrado falha lá, por ter o byte zero.
    if (ehPdf(bytes)) {
      try {
        await conferirPdf(resultado, caminho, bytes);
        resultado.pdfs += 1;
        return;
      } catch (erro) {
        if (!(erro instanceof NaoAbre)) {
          resultado.pdfs += 1;
          throw erro;
        }
      }
    }
    const formato = formatoDaImagem(caminho, bytes);
    if (formato) {
      resultado.imagens += 1;
      if (localizacaoNaImagem(bytes, formato))
        resultado.achados.push({ local: caminho, regra: 'localização' });
      return;
    }
    const motivo = motivoParaNaoLer(caminho, bytes);
    if (motivo === 'fonte') return;
    if (motivo) throw new Falha(motivo);
    resultado.textos += 1;
    const texto = bytes.toString('utf8');
    const publicado = caminho.startsWith(CONTEUDO);
    if (publicado) guardarCitados(resultado, caminho, texto);
    const linhas = texto.split('\n');
    for (const { indice, regra } of dadosNasLinhas(caminho, linhas, {
      publicado,
      decodificar: !soComoVeio,
      certificado: true,
    }))
      resultado.achados.push({ local: `${caminho}:${indice + 1}`, regra });
    if (!soComoVeio) {
      conferirImagensEmbutidas(resultado, caminho, texto);
      conferirDadosEmBase64(resultado, caminho, texto, publicado);
    }
  } catch (erro) {
    resultado.falhas.push(`${caminho}: ${mensagem(erro)}`);
  }
}

/**
 * Um caminho com dado pessoal: a saída o mostra mascarado, aqui e em toda linha (ver ocultar).
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {string} onde Como "nome de arquivo" ou "commit X: nome de arquivo".
 */
function conferirNome(resultado, caminho, onde) {
  const regras = dadosNaLinha(caminho, caminho);
  // Em public/ e no dist/, a máscara cobre também o número colado a uma letra, que as regras não
  // acusam. No resto do repositório, não: ela esconderia as pastas com data no nome.
  const mascarado = /^(?:public|dist)\//.test(caminho)
    ? caminhoParaMostrar(caminho)
    : regras.length > 0
      ? mascarar(caminho)
      : caminho;
  if (mascarado !== caminho) resultado.ocultos.set(caminho, mascarado);
  for (const regra of regras) resultado.achados.push({ local: `${onde} (${mascarado})`, regra });
}

/**
 * Os arquivos do repositório, rastreados ou não, fora os ignorados e os gerados. Um link
 * simbólico falha: a verificação não segue links.
 * @param {Resultado} resultado
 */
function arquivosDoRepositorio(resultado) {
  const raiz = realpathSync(git('rev-parse', '--show-toplevel').trim());
  if (raiz !== realpathSync(process.cwd()))
    throw new Falha(`rode na raiz do repositório (${raiz}).`);
  return git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    .split('\0')
    .filter((caminho) => caminho && !ehGerado(caminho))
    .filter((caminho) => conferirSeEhArquivo(resultado, caminho));
}

/**
 * Se o caminho é um arquivo comum. Um link simbólico vira falha; um apagado fica de fora.
 * @param {Resultado} resultado
 * @param {string} caminho
 */
function conferirSeEhArquivo(resultado, caminho) {
  let info;
  try {
    info = lstatSync(caminho);
  } catch {
    return false;
  }
  if (info.isSymbolicLink())
    resultado.falhas.push(`${caminho}: link simbólico; a verificação não segue links`);
  return info.isFile();
}

async function conferirArvore() {
  if (!existsSync('dist')) throw new Falha('falta o dist/; rode o build antes.');
  const doDist = listarArquivos('dist').map(({ arquivo, tipo }) => ({
    caminho: `dist/${arquivo}`,
    tipo,
  }));
  const resultado = novoResultado();
  const doDistQueSaoArquivos = doDist.filter(({ caminho }) =>
    conferirSeEhArquivo(resultado, caminho),
  );
  for (const { caminho, tipo } of doDistQueSaoArquivos) {
    if (tipo === 'pagina') resultado.paginas += 1;
    if (tipo === 'pagina' || tipo === 'xml')
      conferirMarcacao(resultado, caminho, tipo === 'pagina' ? 'html' : 'xml');
  }
  if (resultado.paginas === 0) throw new Falha('o dist/ não tem nenhuma página; rode o build.');

  // As páginas e os SVG já foram lidos acima; o resto do dist/ (scripts, estilos, .txt,
  // _headers, PDFs, imagens) é lido como os arquivos do repositório.
  const outrosDoDist = doDistQueSaoArquivos
    .filter(({ tipo }) => tipo !== 'pagina' && tipo !== 'xml')
    .map(({ caminho }) => caminho);
  const doRepositorio = arquivosDoRepositorio(resultado);
  for (const caminho of [...doRepositorio, ...doDistQueSaoArquivos.map((item) => item.caminho)])
    conferirNome(resultado, caminho, 'nome de arquivo');
  for (const caminho of [...doRepositorio, ...outrosDoDist])
    if (lstatSync(caminho).size > MAXIMO_POR_ARQUIVO)
      resultado.falhas.push(`${caminho}: grande demais (mais de 50 MB); a verificação não lê`);
    else await conferirArquivo(resultado, caminho, readFileSync(caminho));

  conferirUmTelefoneSo(resultado);
  for (const caminho of pdfsForaDoCurriculo('.')) {
    conferirNome(resultado, caminho, 'nome de arquivo');
    resultado.achados.push({
      local: caminhoParaMostrar(caminho),
      regra: `PDF fora de ${CURRICULO}, ou link simbólico`,
    });
  }

  // Cada PDF citado existe no dist/ e traz o nome da Ivy no texto (CONSTRAINTS.md). O
  // caminho vem de um URL, já normalizado: nunca sai do dist/.
  for (const [citado, onde] of resultado.citados) {
    const arquivo = posix.join('dist', decodificar(citado));
    conferirNome(resultado, arquivo, 'nome de arquivo');
    if (!existsSync(arquivo) || !lstatSync(arquivo).isFile())
      resultado.falhas.push(`falta o ${arquivo}, citado em ${onde}`);
    else if (resultado.comNome.get(arquivo) === false)
      resultado.falhas.push(
        `${arquivo}: citado em ${onde}, sem o nome da Ivy Gabriel no texto; o texto extraído pode estar errado`,
      );
  }
  return {
    resultado,
    escopo: `${resultado.paginas} página(s), ${resultado.pdfs} PDF(s), ${resultado.imagens} imagem(ns) e ${resultado.textos} arquivo(s) de texto`,
  };
}

/**
 * O conteúdo (sha) de cada caminho na base.
 * @param {string} base
 * @returns {Map<string, string>}
 */
function conteudosDaBase(base) {
  return new Map(
    git('ls-tree', '-r', '-z', base)
      .split('\0')
      .filter(Boolean)
      .map((linha) => {
        const [info = '', caminho = ''] = linha.split('\t');
        return [caminho, info.split(' ')[2] ?? ''];
      }),
  );
}

/**
 * Cada conteúdo que entrou no intervalo, em cada caminho em que entrou, com o primeiro commit
 * que o trouxe. Um conteúdo em dois caminhos é conferido nos dois, porque as regras dependem
 * do caminho. O que já estava na base, no mesmo caminho, fica de fora: vem de um merge da
 * base, e não do PR.
 * @param {string} base
 * @param {string[]} commits
 */
function entradasDoIntervalo(base, commits) {
  const naBase = conteudosDaBase(base);
  /** @type {Map<string, { sha: string, caminho: string, commit: string }>} */
  const entradas = new Map();
  for (const commit of commits) {
    // ":modo modo sha sha estado\0caminho\0", contra cada pai; o commit raiz, contra o vazio.
    const partes = git(
      'diff-tree',
      '-r',
      '-m',
      '--root',
      '-z',
      '--no-renames',
      '--no-commit-id',
      commit,
    )
      .split('\0')
      .filter(Boolean);
    for (let i = 0; i + 1 < partes.length; i += 2) {
      const [, modo, , sha = '', estado] = (partes[i] ?? '').split(' ');
      const caminho = partes[i + 1] ?? '';
      if (estado === 'D' || modo === '160000' || naBase.get(caminho) === sha) continue;
      const chave = `${sha} ${caminho}`;
      if (!entradas.has(chave)) entradas.set(chave, { sha, caminho, commit });
    }
  }
  return [...entradas.values()];
}

/**
 * Os bytes de cada conteúdo, lidos de uma vez. Um conteúdo acima do limite não é lido.
 * @param {string[]} shas
 * @returns {Map<string, Buffer | null>}
 */
function lerConteudos(shas) {
  /** @type {Map<string, Buffer | null>} */
  const bytes = new Map();
  if (shas.length === 0) return bytes;
  const tamanhos = execFileSync('git', ['cat-file', '--batch-check'], {
    input: shas.join('\n'),
    encoding: 'utf8',
  })
    .trim()
    .split('\n')
    .map((linha) => Number(linha.split(' ')[2]));
  const lidos = shas.filter((sha, i) => {
    if ((tamanhos[i] ?? Infinity) <= MAXIMO_POR_ARQUIVO) return true;
    bytes.set(sha, null);
    return false;
  });
  if (lidos.length === 0) return bytes;
  const total = lidos.reduce((soma, sha) => soma + (tamanhos[shas.indexOf(sha)] ?? 0) + 100, 0);
  const saida = execFileSync('git', ['cat-file', '--batch'], {
    input: lidos.join('\n'),
    maxBuffer: total + 1024,
  });
  let posicao = 0;
  for (const sha of lidos) {
    const fimDoCabecalho = saida.indexOf(0x0a, posicao);
    const [, tipo, tamanho] = saida.toString('latin1', posicao, fimDoCabecalho).split(' ');
    if (tipo !== 'blob') throw new Falha(`o git não devolveu o conteúdo ${sha}.`);
    const inicio = fimDoCabecalho + 1;
    bytes.set(sha, saida.subarray(inicio, inicio + Number(tamanho)));
    posicao = inicio + Number(tamanho) + 1;
  }
  return bytes;
}

// Os e-mails que não são de uma pessoa, aceitos no autor, no committer e na mensagem: o
// noreply do GitHub e o da linha de coautoria do Claude Code. Lista fechada (decisão da Lead).
const NOREPLY = String.raw`(?:[0-9]+\+)?[A-Za-z0-9-]+@users\.noreply\.github\.com|noreply@anthropic\.com`;
const EMAIL_DE_COMMIT = new RegExp(`^(?:${NOREPLY})$`, 'i');
// O committer que o GitHub grava em todo merge de PR e no "Update branch". Vale só no campo do
// committer: no autor e na mensagem, continua fora da lista.
const COMMITTER_DO_GITHUB = /^noreply@github\.com$/i;
const NOREPLY_NA_MENSAGEM = new RegExp(
  `(?<![A-Za-z0-9._%+-])(?:${NOREPLY})(?![A-Za-z0-9.-])`,
  'gi',
);

/**
 * O autor, o committer e a mensagem de cada commit, e os nomes de arquivo, pelas regras de
 * texto. A saída diz o commit, nunca o valor.
 * @param {Resultado} resultado
 * @param {string} intervalo
 */
function conferirCommits(resultado, intervalo) {
  const registros = git('log', '--format=%H%x1f%an%x1f%ae%x1f%cn%x1f%ce%x1f%B%x1e', intervalo)
    .split('\x1e')
    .map((registro) => registro.replace(/^\n/, ''))
    .filter(Boolean);
  for (const registro of registros) {
    const [
      sha = '',
      autor = '',
      emailDoAutor = '',
      committer = '',
      emailDoCommitter = '',
      corpo = '',
    ] = registro.split('\x1f');
    const commit = `commit ${sha.slice(0, 12)}`;
    /** @param {string} local @param {string[]} regras */
    const acusar = (local, regras) => {
      for (const regra of regras) resultado.achados.push({ local: `${commit} (${local})`, regra });
    };
    for (const [quem, nome, email] of [
      ['autor', autor, emailDoAutor],
      ['committer', committer, emailDoCommitter],
    ]) {
      acusar(`nome do ${quem}`, dadosNaLinha('', nome ?? ''));
      // O e-mail das fixtures (.test) vale também: é o dos repositórios dos testes.
      const doGithub = quem === 'committer' && COMMITTER_DO_GITHUB.test(email ?? '');
      if (!doGithub && !EMAIL_DE_COMMIT.test(email ?? '') && !emailDaLista(email ?? ''))
        acusar(`e-mail do ${quem}`, ['email-fora-da-lista']);
    }
    const linhas = corpo.replace(NOREPLY_NA_MENSAGEM, '').split('\n');
    for (const { indice, regra } of dadosNasLinhas('', linhas))
      resultado.achados.push({ local: `${commit} (mensagem, linha ${indice + 1})`, regra });
  }
}

/**
 * Soma aos telefones do PR os que já estão nos currículos da base: sem eles, um número diferente
 * entraria sozinho no histórico. O resto do que há na base não é deste PR.
 * @param {Resultado} resultado
 * @param {string} base
 */
async function somarTelefonesDaBase(resultado, base) {
  if (resultado.telefones.size === 0) return;
  const naBase = conteudosDaBase(base);
  for (const caminho of COM_TELEFONE) {
    const sha = naBase.get(caminho);
    if (!sha) continue;
    const daBase = novoResultado();
    const bytes = lerConteudos([sha]).get(sha);
    if (bytes) await conferirArquivo(daBase, caminho, bytes);
    else daBase.falhas.push(`${caminho}: grande demais (mais de 50 MB); a verificação não lê`);
    resultado.falhas.push(...daBase.falhas.map((falha) => `na base: ${falha}`));
    for (const telefone of daBase.telefones.keys())
      resultado.telefones.set(
        telefone,
        (resultado.telefones.get(telefone) ?? new Set()).add(`${caminho} (na base)`),
      );
  }
}

async function conferirHistorico() {
  const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new Falha(`a base "${base}" não existe; o CI precisa do checkout com fetch-depth: 0.`);
  }
  const intervalo = `${base}..HEAD`;
  const commits = git('rev-list', intervalo).split('\n').filter(Boolean);
  if (commits.length === 0)
    throw new Falha(`o intervalo ${intervalo} está vazio; não há o que conferir.`);
  const resultado = novoResultado();
  conferirCommits(resultado, intervalo);
  const entradas = entradasDoIntervalo(base, commits).filter(({ caminho }) => !ehGerado(caminho));
  for (const { caminho, commit } of entradas)
    conferirNome(resultado, caminho, `commit ${commit.slice(0, 12)}: nome de arquivo`);
  const conteudos = lerConteudos([...new Set(entradas.map(({ sha }) => sha))]);
  for (const { sha, caminho } of entradas) {
    const bytes = conteudos.get(sha);
    if (bytes)
      await conferirArquivo(resultado, caminho, bytes, {
        soComoVeio: caminho.startsWith('tests/'),
      });
    else resultado.falhas.push(`${caminho}: grande demais (mais de 50 MB); a verificação não lê`);
  }
  await somarTelefonesDaBase(resultado, base);
  conferirUmTelefoneSo(resultado);
  return {
    resultado,
    escopo: `${commits.length} commit(s) de ${intervalo}: ${resultado.pdfs} PDF(s), ${resultado.imagens} imagem(ns) e ${resultado.textos} arquivo(s) de texto`,
  };
}

/**
 * Troca, numa linha da saída, os caminhos com dado pessoal no nome.
 * @param {Resultado} resultado
 * @param {string} linha
 */
function ocultar(resultado, linha) {
  let saida = linha;
  for (const [caminho, mascarado] of resultado.ocultos)
    saida = saida.replaceAll(caminho, mascarado);
  return saida;
}

try {
  const modo = process.argv[2];
  if (modo !== undefined && modo !== 'historico' && !modo.startsWith('--'))
    throw new Falha(`modo desconhecido "${modo}"; use historico ou nenhum.`);
  if (modo !== 'historico' && process.argv.includes('--base'))
    throw new Falha('--base só vale com historico.');
  const { resultado, escopo } =
    modo === 'historico' ? await conferirHistorico() : await conferirArvore();
  const achados = [
    ...new Set(
      resultado.achados.map(({ local, regra }) => ocultar(resultado, `${local}: ${regra}`)),
    ),
  ];
  resultado.falhas = resultado.falhas.map((falha) => ocultar(resultado, falha));
  if (achados.length > 0)
    console.error(
      `Dados pessoais: ${achados.length} achado(s) em ${escopo}, valores omitidos:\n${achados.map((a) => `  ${a}`).join('\n')}`,
    );
  if (resultado.falhas.length > 0) {
    console.error(
      `Dados pessoais: não deu para conferir tudo em ${escopo}:\n${resultado.falhas.map((f) => `  ${f}`).join('\n')}`,
    );
    process.exit(2);
  }
  if (achados.length > 0) process.exit(1);
  console.log(`Dados pessoais: nada achado em ${escopo}.`);
} catch (erro) {
  const motivo = erro instanceof Falha ? erro.message : `erro inesperado: ${mensagem(erro)}`;
  console.error(`Dados pessoais: não deu para conferir, ${motivo}`);
  process.exit(2);
}
