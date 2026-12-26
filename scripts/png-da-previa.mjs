// O arquivo da imagem de prévia do link (R-07): o PNG de cada idioma, em public/midia/, com o que
// está escrito nele guardado num campo de texto. É assim que o teste e a trava da produção sabem
// de que conteúdo a imagem é, sem ler o desenho. Quem a desenha é o scripts/imagem-de-previa.mjs.
// O arquivo só tem o desenho e esse campo: nenhuma data, programa, pessoa ou lugar.
// https://www.w3.org/TR/png-3/ (blocos, em "5 Datastream structure", e "11.3.3.4 iTXt")
import { lstatSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { crc32 } from 'node:zlib';

/** As medidas do desenho (processo/telas/13-previa-*-1200x630.png), em pixels. */
export const LARGURA = 1200;
export const ALTURA = 630;
// O WhatsApp costuma não mostrar uma imagem maior (R-07).
const MAXIMO_DE_BYTES = 300 * 1024;

const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
// "Description" é um dos nomes que o padrão registra. Depois dele: sem compressão, sem idioma e
// sem nome traduzido. O texto vem em seguida, em UTF-8.
const CAMPO = Buffer.from('Description\0\0\0\0\0', 'latin1');
const DO_DESENHO = ['IHDR', 'IDAT', 'IEND'];

const PASTA = 'public/midia';

/** @param {'pt' | 'en'} idioma */
export function caminhoDaImagem(idioma) {
  return `${PASTA}/previa-${idioma}.png`;
}

/**
 * Os blocos do arquivo: 4 bytes de tamanho, 4 de tipo, os dados e 4 de soma.
 * @param {Buffer} png
 * @returns {Array<{ tipo: string, dados: Buffer, inteiro: Buffer }>}
 */
function lerBlocos(png) {
  if (!png.subarray(0, ASSINATURA.length).equals(ASSINATURA)) throw new Error('não é um PNG');
  const blocos = [];
  let inicio = ASSINATURA.length;
  while (inicio < png.length) {
    const fim = inicio + 8 > png.length ? Infinity : inicio + 12 + png.readUInt32BE(inicio);
    if (fim > png.length) throw new Error('está cortado');
    if (crc32(png.subarray(inicio + 4, fim - 4)) !== png.readUInt32BE(fim - 4))
      throw new Error('está danificado');
    const tipo = png.toString('latin1', inicio + 4, inicio + 8);
    blocos.push({
      tipo,
      dados: png.subarray(inicio + 8, fim - 4),
      inteiro: png.subarray(inicio, fim),
    });
    if (tipo === 'IEND' && fim > inicio + 12) throw new Error('tem dados no bloco do fim');
    if (tipo === 'IEND' && fim < png.length) throw new Error('tem algo depois do fim da imagem');
    inicio = fim;
  }
  if (blocos.at(-1)?.tipo !== 'IEND') throw new Error('está cortado');
  return blocos;
}

/**
 * @param {string} tipo
 * @param {Buffer} dados
 */
function criarBloco(tipo, dados) {
  const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados]);
  const bloco = Buffer.alloc(corpo.length + 8);
  bloco.writeUInt32BE(dados.length, 0);
  bloco.set(corpo, 4);
  bloco.writeUInt32BE(crc32(corpo), corpo.length + 4);
  return bloco;
}

/**
 * O mesmo desenho só com o campo de texto: qualquer outro metadado do navegador sai.
 * @param {Buffer} png
 * @param {string} textos
 */
export function comTextos(png, textos) {
  const [cabecalho, ...resto] = lerBlocos(png).filter(({ tipo }) => DO_DESENHO.includes(tipo));
  if (cabecalho?.tipo !== 'IHDR') throw new Error('não tem o cabeçalho da imagem');
  const campo = criarBloco('iTXt', Buffer.concat([CAMPO, Buffer.from(textos, 'utf8')]));
  return Buffer.concat([
    ASSINATURA,
    cabecalho.inteiro,
    campo,
    ...resto.map(({ inteiro }) => inteiro),
  ]);
}

/**
 * As medidas e o texto de uma imagem gravada pelo comando. Um arquivo danificado, ou com outro
 * bloco, é recusado: pode trazer o que ninguém conferiu. O desenho em si não é lido.
 * @param {Buffer} png
 */
export function lerPng(png) {
  const [cabecalho, campo, ...resto] = lerBlocos(png);
  const desenho = resto.slice(0, -1); // O último é o IEND, que o lerBlocos já conferiu.
  const estranho = desenho.find(({ tipo }) => tipo !== 'IDAT');
  if (estranho) throw new Error(`traz um bloco ${estranho.tipo}, que não é do desenho`);
  if (cabecalho?.tipo !== 'IHDR' || cabecalho.dados.length !== 13)
    throw new Error('não tem o cabeçalho da imagem');
  if (campo?.tipo !== 'iTXt' || !campo.dados.subarray(0, CAMPO.length).equals(CAMPO))
    throw new Error('não traz o campo de texto com o que está escrito nela');
  if (desenho.length === 0) throw new Error('não tem o desenho');
  return {
    largura: cabecalho.dados.readUInt32BE(0),
    altura: cabecalho.dados.readUInt32BE(4),
    textos: campo.dados.toString('utf8', CAMPO.length),
  };
}

/**
 * Um link simbólico no caminho levaria a leitura e a gravação para fora do projeto.
 * @param {string} raiz
 */
function conferirPasta(raiz) {
  for (const pasta of ['public', PASTA]) {
    const info = lstatSync(join(raiz, pasta), { throwIfNoEntry: false });
    if (info && !info.isDirectory())
      throw new Error(`${pasta}: precisa ser uma pasta de verdade, sem link simbólico no caminho.`);
  }
}

/**
 * Grava a imagem no lugar da anterior. Apagar antes tira também um link simbólico, em vez de
 * escrever no arquivo para onde ele aponta.
 * @param {string} raiz
 * @param {'pt' | 'en'} idioma
 * @param {Buffer} png
 */
export function gravarImagem(raiz, idioma, png) {
  conferirPasta(raiz);
  mkdirSync(join(raiz, PASTA), { recursive: true });
  const arquivo = join(raiz, caminhoDaImagem(idioma));
  rmSync(arquivo, { force: true });
  writeFileSync(arquivo, png, { flag: 'wx' });
}

/** @param {string} arquivo */
function conferirImagem(arquivo) {
  const info = lstatSync(arquivo);
  if (!info.isFile()) throw new Error('não é um arquivo comum (é uma pasta ou um link)');
  if (info.size > MAXIMO_DE_BYTES) throw new Error('passa de 300 KB');
  const imagem = lerPng(readFileSync(arquivo));
  if (imagem.largura !== LARGURA || imagem.altura !== ALTURA)
    throw new Error(`mede ${imagem.largura} × ${imagem.altura}, e não ${LARGURA} × ${ALTURA}`);
  return imagem;
}

/**
 * A imagem de cada idioma que tem uma, já conferida. Sem o arquivo, o idioma fica de fora, e a
 * prévia dele sai só com o texto. Um arquivo que não serve é um erro.
 * @param {string} raiz
 * @returns {import('../src/previa/imagem').ImagensDaPrevia}
 */
export function lerImagensDaPrevia(raiz) {
  conferirPasta(raiz);
  const idiomas = /** @type {const} */ (['pt', 'en']);
  return Object.fromEntries(
    idiomas.flatMap((idioma) => {
      const arquivo = caminhoDaImagem(idioma);
      if (!lstatSync(join(raiz, arquivo), { throwIfNoEntry: false })) return [];
      try {
        const imagem = conferirImagem(join(raiz, arquivo));
        return [[idioma, { endereco: arquivo.replace('public/', '/'), ...imagem }]];
      } catch (erro) {
        const motivo = erro instanceof Error ? erro.message : String(erro);
        throw new Error(`${arquivo}: ${motivo}. Rode npm run imagem-de-previa.`, { cause: erro });
      }
    }),
  );
}
