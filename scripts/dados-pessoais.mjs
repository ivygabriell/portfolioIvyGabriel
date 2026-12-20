#!/usr/bin/env node
// Sem telefone nem dado pessoal (CONSTRAINTS.md): o que o site publica não traz telefone,
// CPF, link de telefone, e-mail fora da lista nem foto com localização. Mudar este script
// para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso:
//   node scripts/dados-pessoais.mjs                       o dist/ e os arquivos do repositório
//   node scripts/dados-pessoais.mjs historico [--base <ref>]
//                                                         os PDFs, as imagens e o conteúdo de
//                                                         cada commit de <ref>..HEAD, inclusive
//                                                         os já apagados (padrão: $BASE_DO_DIFF
//                                                         ou origin/main)
//
// Código 0: nada achado. Código 1: achou. Código 2: não deu para conferir (sem o dist/, uma
// página sem texto, um PDF ou uma imagem que não dá para ler, um PDF citado que falta, base
// ausente ou intervalo vazio). A saída diz a regra e o lugar, nunca o valor.
//
// O que se lê, com as regras de scripts/regras-de-dados-pessoais.mjs:
// - as páginas e os SVG do dist/: o texto, por linha como o navegador mostra, os atributos
//   (também com os %XX decodificados), os comentários e os scripts de dados;
// - o conteúdo (conteudo/), por linha;
// - todo PDF do repositório e do dist/ (pela extensão ou por um %PDF- no primeiro
//   quilobyte): o texto de cada página, os links e comentários, o índice e os metadados. Um
//   PDF cifrado, cortado, com uma página sem texto (só imagem) ou com arquivo anexado não
//   passa. O currículo (public/curriculo/) e todo PDF citado precisam trazer o nome da Ivy
//   no texto: é a prova de que o texto extraído é o que se lê na página;
// - os PDFs citados: por um caminho (/curriculo/a.pdf), por um link relativo numa página ou
//   por um endereço do próprio site (a prévia ou o SITE_URL). Cada um precisa existir no
//   dist/, inclusive os que o Vite gera em /assets/;
// - toda imagem do repositório e do dist/, pela localização (localizacao-nas-imagens.mjs),
//   inclusive as fotos sem compressão dentro de um PDF.
// Limites conhecidos, que a pessoa confere antes do envio: endereço, texto dentro de imagem,
// fotos comprimidas dentro de um PDF, versões antigas guardadas dentro do próprio PDF,
// vídeos e o que regras-de-dados-pessoais.mjs lista.
//
// O pdfjs-dist e o ExifReader vêm do projeto (a pasta atual), como o jsdom em ler-html.mjs,
// porque o CI roda os verificadores de uma cópia fora do repositório.
import { execFileSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { extname, join, posix } from 'node:path';
import { pathToFileURL } from 'node:url';
import { git, mensagem, opcao } from './apoio.mjs';
import { listarArquivos } from './arquivos-do-dist.mjs';
import { lerHtml, lerXml } from './ler-html.mjs';
import {
  formatoDaImagem,
  localizacaoNaImagem,
  localizacaoNosBlocosExif,
  localizacaoNoXmp,
} from './localizacao-nas-imagens.mjs';
import { dadosNaLinha, dadosNasLinhas, decodificar } from './regras-de-dados-pessoais.mjs';
import { ehGerado } from './regras-do-piso.mjs';

const carregar = createRequire(join(process.cwd(), 'package.json'));
const CURRICULO = 'public/curriculo/';
const CONTEUDO = 'conteudo/';
// Acima disso, o arquivo não é lido: um PDF ou uma imagem desse tamanho não é do site.
const MAXIMO_POR_ARQUIVO = 50 * 1024 * 1024;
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

class Falha extends Error {}

/**
 * - citados: o caminho no site de cada PDF citado, e onde foi citado.
 * - comNome: para cada PDF lido, se o texto traz o nome da Ivy.
 * @typedef {{ local: string, regra: string }} Achado
 * @typedef {{
 *   achados: Achado[], falhas: string[], origens: Set<string>,
 *   citados: Map<string, string>, comNome: Map<string, boolean>,
 *   paginas: number, pdfs: number, imagens: number, conteudos: number,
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
    paginas: 0,
    pdfs: 0,
    imagens: 0,
    conteudos: 0,
  };
}

/**
 * @param {Resultado} resultado
 * @param {string} local
 * @param {string} caminho
 * @param {string[]} textos
 */
function conferirTextos(resultado, local, caminho, textos) {
  for (const texto of textos)
    for (const linha of texto.split('\n'))
      for (const regra of dadosNaLinha(caminho, linha)) resultado.achados.push({ local, regra });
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
 * As linhas do texto como o navegador as mostra e os outros textos: atributos, comentários
 * e o conteúdo dos scripts. O <template> entra também. As linhas vêm duas vezes: coladas,
 * como o navegador junta o texto de elementos vizinhos (<span>A</span><span>B</span> é
 * "AB"), e com um espaço em cada fronteira de elemento ("A B"), para um número logo depois
 * de uma palavra não passar.
 * @param {Document} documento
 */
function lerDocumento(documento) {
  const coladas = [''];
  const separadas = [''];
  /** @type {string[]} */
  const outros = [];
  /** @type {string[]} */
  const atributos = [];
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
      if (filho.nodeType === filho.TEXT_NODE) {
        const pai = filho.parentNode?.nodeName.toLowerCase();
        const texto = /** @type {Text} */ (filho).data;
        if (pai === 'script' || pai === 'style') outros.push(texto);
        else juntar(texto);
      } else if (filho.nodeType === filho.COMMENT_NODE) {
        outros.push(/** @type {Comment} */ (filho).data);
      } else if (filho.nodeType === filho.ELEMENT_NODE) {
        const elemento = /** @type {Element} */ (filho);
        for (const { value } of elemento.attributes) {
          outros.push(value, decodificar(value));
          atributos.push(value.trim());
        }
        const fronteira = BLOCOS.has(elemento.localName)
          ? quebrar
          : () => (separadas[separadas.length - 1] += ' ');
        fronteira();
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
  return { coladas: limpar(coladas), separadas: limpar(separadas), outros, atributos };
}

/**
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {'html' | 'xml'} formato
 */
function conferirMarcacao(resultado, caminho, formato) {
  const texto = readFileSync(caminho, 'utf8');
  guardarCitados(resultado, caminho, texto);
  let documento;
  try {
    documento = formato === 'html' ? lerHtml(texto) : lerXml(texto);
  } catch (erro) {
    resultado.falhas.push(`${caminho}: não deu para ler (${mensagem(erro)})`);
    return;
  }
  const { coladas, separadas, outros, atributos } = lerDocumento(documento);
  const pagina = `${SITE_DA_PREVIA}/${caminho.slice('dist/'.length)}`;
  for (const atributo of atributos)
    if (ATRIBUTO_COM_PDF.test(atributo)) guardarCitado(resultado, caminho, atributo, pagina);
  if (formato === 'html' && coladas.every((linha) => linha === '')) {
    resultado.falhas.push(`${caminho}: página sem texto`);
    return;
  }
  for (const linhas of [coladas, separadas])
    for (const { regra } of dadosNasLinhas(caminho, linhas))
      resultado.achados.push({ local: caminho, regra });
  conferirTextos(resultado, caminho, caminho, outros);
}

/**
 * Os leitores de PDF aceitam o cabeçalho em qualquer lugar do primeiro quilobyte.
 * @param {Buffer} bytes
 */
function ehPdf(bytes) {
  return bytes.subarray(0, 1024).includes('%PDF-');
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

/** @param {string} texto */
function semAcentosNemEspacos(texto) {
  return texto
    .normalize('NFKD')
    .replace(/[^A-Za-z]/g, '')
    .toLowerCase();
}

/**
 * O texto da página, por linha, como o pdfjs-dist o extrai.
 * @param {import('pdfjs-dist').PDFPageProxy} pagina
 */
async function linhasDaPagina(pagina) {
  const linhas = [''];
  for (const item of (await pagina.getTextContent()).items) {
    if (!('str' in item)) continue;
    linhas[linhas.length - 1] += item.str;
    if (item.hasEOL) linhas.push('');
  }
  return linhas;
}

/**
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {Buffer} bytes
 */
async function conferirPdf(resultado, caminho, bytes) {
  if (!ehPdf(bytes)) throw new Falha('não é um PDF');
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
    throw new Falha(`não deu para ler (${mensagem(erro)})`);
  }
  try {
    const { info, metadata } = await documento.getMetadata();
    if (/** @type {{ EncryptFilterName?: unknown }} */ (info).EncryptFilterName)
      throw new Falha('cifrado; a verificação só lê PDF sem cifra');
    if ((await documento.getAttachments()) !== null)
      resultado.achados.push({ local: caminho, regra: 'arquivo anexado' });

    let texto = '';
    for (let numero = 1; numero <= documento.numPages; numero += 1) {
      const pagina = await documento.getPage(numero);
      const linhas = await linhasDaPagina(pagina);
      if (linhas.every((linha) => linha.trim() === ''))
        throw new Falha(`página ${numero} sem texto; um PDF só de imagem não dá para conferir`);
      texto += linhas.join('');
      const local = `${caminho} (página ${numero})`;
      for (const { regra } of dadosNasLinhas(caminho, linhas))
        resultado.achados.push({ local, regra });
      const anotacoes = await pagina.getAnnotations();
      if (anotacoes.some((anotacao) => anotacao.annotationType === AnnotationType.FILEATTACHMENT))
        resultado.achados.push({ local: caminho, regra: 'arquivo anexado' });
      conferirTextos(resultado, local, caminho, textosDe(anotacoes));
    }

    const xmp = metadata?.getRaw() ?? '';
    const local = `${caminho} (metadados)`;
    conferirTextos(resultado, local, caminho, [...textosDe(info), xmp]);
    conferirTextos(resultado, local, caminho, textosDe(await documento.getOutline()));
    if (localizacaoNoXmp(xmp) || localizacaoNosBlocosExif(bytes))
      resultado.achados.push({ local: caminho, regra: 'localização' });
    const comNome = semAcentosNemEspacos(texto).includes('ivygabriel');
    resultado.comNome.set(caminho, comNome);
    if (caminho.startsWith(CURRICULO) && !comNome)
      throw new Falha('sem o nome da Ivy Gabriel no texto; o texto extraído pode estar errado');
  } finally {
    await tarefa.destroy();
  }
}

/**
 * Um PDF, uma imagem ou um arquivo do conteúdo. Os outros arquivos não são lidos.
 * @param {Resultado} resultado
 * @param {string} caminho
 * @param {Buffer} bytes
 */
async function conferirArquivo(resultado, caminho, bytes) {
  try {
    if (bytes.length > MAXIMO_POR_ARQUIVO)
      throw new Falha('grande demais (mais de 50 MB); a verificação não lê');
    if (extname(caminho).toLowerCase() === '.pdf' || ehPdf(bytes)) {
      resultado.pdfs += 1;
      await conferirPdf(resultado, caminho, bytes);
      return;
    }
    const formato = formatoDaImagem(caminho, bytes);
    if (formato) {
      resultado.imagens += 1;
      if (localizacaoNaImagem(bytes, formato))
        resultado.achados.push({ local: caminho, regra: 'localização' });
      return;
    }
  } catch (erro) {
    resultado.falhas.push(`${caminho}: ${mensagem(erro)}`);
    return;
  }
  if (!caminho.startsWith(CONTEUDO)) return;
  resultado.conteudos += 1;
  const texto = bytes.toString('utf8');
  guardarCitados(resultado, caminho, texto);
  for (const { indice, regra } of dadosNasLinhas(caminho, texto.split('\n')))
    resultado.achados.push({ local: `${caminho}:${indice + 1}`, regra });
}

/** Os arquivos do repositório, rastreados ou não, fora os ignorados e os gerados. */
function arquivosDoRepositorio() {
  const raiz = realpathSync(git('rev-parse', '--show-toplevel').trim());
  if (raiz !== realpathSync(process.cwd()))
    throw new Falha(`rode na raiz do repositório (${raiz}).`);
  return git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
    .split('\0')
    .filter((caminho) => caminho && !ehGerado(caminho))
    .filter((caminho) => existsSync(caminho) && lstatSync(caminho).isFile());
}

async function conferirArvore() {
  if (!existsSync('dist')) throw new Falha('falta o dist/; rode o build antes.');
  const doDist = listarArquivos('dist').map(({ arquivo, tipo }) => ({
    caminho: `dist/${arquivo}`,
    tipo,
  }));
  const resultado = novoResultado();
  for (const { caminho, tipo } of doDist) {
    if (tipo === 'pagina') resultado.paginas += 1;
    if (tipo === 'pagina' || tipo === 'xml')
      conferirMarcacao(resultado, caminho, tipo === 'pagina' ? 'html' : 'xml');
  }
  if (resultado.paginas === 0) throw new Falha('o dist/ não tem nenhuma página; rode o build.');

  const doRepositorio = arquivosDoRepositorio();
  const binariosDoDist = doDist
    .filter(({ caminho, tipo }) => tipo === 'outro' && lstatSync(caminho).isFile())
    .map(({ caminho }) => caminho);
  for (const caminho of [...doRepositorio, ...binariosDoDist])
    await conferirArquivo(resultado, caminho, readFileSync(caminho));

  // Cada PDF citado existe no dist/ e traz o nome da Ivy no texto (CONSTRAINTS.md). O
  // caminho vem de um URL, já normalizado: nunca sai do dist/.
  for (const [citado, onde] of resultado.citados) {
    const arquivo = posix.join('dist', decodificar(citado));
    if (!existsSync(arquivo) || !lstatSync(arquivo).isFile())
      resultado.falhas.push(`falta o ${arquivo}, citado em ${onde}`);
    else if (resultado.comNome.get(arquivo) === false)
      resultado.falhas.push(
        `${arquivo}: citado em ${onde}, sem o nome da Ivy Gabriel no texto; o texto extraído pode estar errado`,
      );
  }
  return {
    resultado,
    escopo: `${resultado.paginas} página(s), ${resultado.pdfs} PDF(s), ${resultado.imagens} imagem(ns) e ${resultado.conteudos} arquivo(s) de conteúdo`,
  };
}

/**
 * Os blobs que entraram no intervalo, com o caminho em que apareceram primeiro.
 * @param {string} intervalo
 */
function blobsDoIntervalo(intervalo) {
  const comNomes = git('rev-list', '--objects', '--filter=object:type=blob', intervalo)
    .split('\n')
    .filter((linha) => linha.includes(' '))
    .map((linha) => ({
      sha: linha.slice(0, linha.indexOf(' ')),
      caminho: linha.slice(linha.indexOf(' ') + 1),
    }));
  if (comNomes.length === 0) return [];
  const saida = execFileSync('git', ['cat-file', '--batch'], {
    input: comNomes.map(({ sha }) => sha).join('\n'),
    maxBuffer: 2 * 1024 * 1024 * 1024,
  });
  /** @type {Array<{ caminho: string, bytes: Buffer }>} */
  const blobs = [];
  let posicao = 0;
  for (const { caminho } of comNomes) {
    const fimDoCabecalho = saida.indexOf(0x0a, posicao);
    const [, tipo, tamanho] = saida.toString('latin1', posicao, fimDoCabecalho).split(' ');
    if (tipo !== 'blob') throw new Falha(`o git não devolveu o blob de ${caminho}.`);
    const inicio = fimDoCabecalho + 1;
    blobs.push({ caminho, bytes: saida.subarray(inicio, inicio + Number(tamanho)) });
    posicao = inicio + Number(tamanho) + 1;
  }
  return blobs;
}

async function conferirHistorico() {
  const base = opcao('--base', process.env.BASE_DO_DIFF || 'origin/main');
  try {
    git('rev-parse', '--verify', '--quiet', `${base}^{commit}`);
  } catch {
    throw new Falha(`a base "${base}" não existe; o CI precisa do checkout com fetch-depth: 0.`);
  }
  const intervalo = `${base}..HEAD`;
  const commits = Number(git('rev-list', '--count', intervalo).trim());
  if (commits === 0) throw new Falha(`o intervalo ${intervalo} está vazio; não há o que conferir.`);
  const resultado = novoResultado();
  for (const { caminho, bytes } of blobsDoIntervalo(intervalo))
    if (!ehGerado(caminho)) await conferirArquivo(resultado, caminho, bytes);
  return {
    resultado,
    escopo: `${commits} commit(s) de ${intervalo}: ${resultado.pdfs} PDF(s), ${resultado.imagens} imagem(ns) e ${resultado.conteudos} arquivo(s) de conteúdo`,
  };
}

try {
  const modo = process.argv[2];
  if (modo !== undefined && modo !== 'historico' && !modo.startsWith('--'))
    throw new Falha(`modo desconhecido "${modo}"; use historico ou nenhum.`);
  const { resultado, escopo } =
    modo === 'historico' ? await conferirHistorico() : await conferirArvore();
  const achados = [...new Set(resultado.achados.map(({ local, regra }) => `${local}: ${regra}`))];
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
