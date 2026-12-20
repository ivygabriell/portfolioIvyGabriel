// Localização nas imagens, da linha "Sem telefone nem dado pessoal" do CONSTRAINTS.md.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// - O formato vem dos primeiros bytes, e não só da extensão: uma foto sem extensão ou com a
//   extensão errada também é lida. Uma extensão de imagem com outro conteúdo falha.
// - O arquivo é percorrido de ponta a ponta antes de ler os metadados: um arquivo cortado ou
//   com dados depois do fim falha, porque o ExifReader lê só o que encontra e não reclama.
// - A localização é qualquer etiqueta GPS que o ExifReader encontra (EXIF e XMP), qualquer
//   bloco "Exif" do arquivo (uma segunda foto colada no fim, por exemplo) e as etiquetas de
//   localização do XMP no texto do arquivo e nos blocos comprimidos do PNG, que o ExifReader
//   não descomprime.
// - Lê JPEG, PNG, WebP, AVIF, HEIC e GIF. TIFF, BMP, ICO e JPEG XL falham: o site não os
//   usa, e a verificação não os lê. Limite conhecido: vídeos não são lidos.
// - O ExifReader vem sempre do projeto (a pasta atual), como o jsdom em ler-html.mjs.
import { createRequire } from 'node:module';
import { extname, join } from 'node:path';
import { crc32, inflateSync } from 'node:zlib';

const carregar = createRequire(join(process.cwd(), 'package.json'));

/**
 * @typedef {'jpeg' | 'png' | 'webp' | 'bmff' | 'gif' | 'outro'} Formato
 * @typedef {Record<string, Record<string, unknown> | undefined>} Etiquetas
 */

// As de imagem que a verificação lê, e as que ela recusa (TIFF, BMP, ICO e JPEG XL).
const EXTENSOES = new Set([
  ...['.jpg', '.jpeg', '.jfif', '.png', '.webp', '.avif', '.heic', '.heif', '.gif'],
  ...['.tif', '.tiff', '.bmp', '.ico', '.jxl'],
]);
// As marcas do ftyp das imagens HEIF (ISO/IEC 23008-12) e AVIF.
const MARCAS_DE_IMAGEM = new Set([
  'avif',
  'avis',
  'heic',
  'heix',
  'heim',
  'heis',
  'hevc',
  'hevx',
  'mif1',
  'msf1',
  'mif2',
]);
const LOCALIZACAO_NO_XMP =
  /GPS(?:Latitude|Longitude|Altitude|Position|Coordinates)|Location(?:Shown|Created)/;
const EXIF = Buffer.from('Exif\0\0', 'latin1');

/**
 * @param {Buffer} bytes
 * @param {string} texto
 * @param {number} [posicao]
 */
function comeca(bytes, texto, posicao = 0) {
  return bytes.subarray(posicao, posicao + texto.length).equals(Buffer.from(texto, 'latin1'));
}

/**
 * O formato da imagem, ou null se o arquivo não for uma imagem.
 * @param {string} arquivo
 * @param {Buffer} bytes
 * @returns {Formato | null}
 */
export function formatoDaImagem(arquivo, bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (comeca(bytes, '\x89PNG\r\n\x1a\n')) return 'png';
  if (comeca(bytes, 'RIFF') && comeca(bytes, 'WEBP', 8)) return 'webp';
  if (comeca(bytes, 'GIF87a') || comeca(bytes, 'GIF89a')) return 'gif';
  if (comeca(bytes, 'ftyp', 4)) {
    const tamanho = Math.min(bytes.readUInt32BE(0), bytes.length);
    for (let posicao = 8; posicao + 4 <= tamanho; posicao += 4)
      if (MARCAS_DE_IMAGEM.has(bytes.toString('latin1', posicao, posicao + 4))) return 'bmff';
  }
  const outra = comeca(bytes, 'II*\0') || comeca(bytes, 'MM\0*') || comeca(bytes, '\xff\x0a');
  if (outra || EXTENSOES.has(extname(arquivo).toLowerCase())) return 'outro';
  return null;
}

/** @param {number | undefined} marca Os marcadores RST0 a RST7, que não têm tamanho. */
function ehRst(marca) {
  return marca !== undefined && marca >= 0xd0 && marca <= 0xd7;
}

/**
 * Depois do SOS vêm os dados da imagem, até o próximo marcador que não seja FF00 nem RST.
 * Devolve a posição desse marcador, ou o fim do arquivo.
 * @param {Buffer} bytes
 * @param {number} posicao
 */
function fimDosDados(bytes, posicao) {
  let atual = posicao;
  while (atual + 1 < bytes.length) {
    const seguinte = bytes[atual + 1];
    if (bytes[atual] === 0xff && seguinte !== 0x00 && !ehRst(seguinte)) return atual;
    atual += 1;
  }
  return bytes.length;
}

/**
 * Percorre um JPEG a partir de `inicio` e devolve onde ele termina, depois do EOI.
 * https://www.w3.org/Graphics/JPEG/itu-t81.pdf, anexo B.
 * @param {Buffer} bytes
 * @param {number} inicio
 */
function fimDoJpeg(bytes, inicio) {
  let posicao = inicio + 2;
  for (;;) {
    while (bytes[posicao] === 0xff && bytes[posicao + 1] === 0xff) posicao += 1;
    if (posicao + 2 > bytes.length) throw new Error('JPEG cortado');
    if (bytes[posicao] !== 0xff) throw new Error('JPEG com um marcador inválido');
    const marca = bytes[posicao + 1];
    if (marca === 0xd9) return posicao + 2;
    if (ehRst(marca) || marca === 0x01) {
      posicao += 2;
      continue;
    }
    if (posicao + 4 > bytes.length) throw new Error('JPEG cortado');
    posicao += 2 + bytes.readUInt16BE(posicao + 2);
    if (posicao > bytes.length) throw new Error('JPEG cortado');
    if (marca === 0xda) posicao = fimDosDados(bytes, posicao);
  }
}

/** @param {Buffer} bytes */
function conferirJpeg(bytes) {
  // Várias imagens coladas (as do MPF de um celular, por exemplo) são lidas uma a uma.
  for (let posicao = 0; posicao < bytes.length;) {
    if (!(bytes[posicao] === 0xff && bytes[posicao + 1] === 0xd8))
      throw new Error('dados depois do fim do JPEG');
    posicao = fimDoJpeg(bytes, posicao);
  }
  return [];
}

/**
 * Percorre os blocos do PNG e devolve o texto dos blocos comprimidos.
 * https://www.w3.org/TR/png-3/#5Chunk-layout
 * @param {Buffer} bytes
 */
function conferirPng(bytes) {
  /** @type {Buffer[]} */
  const textos = [];
  let posicao = 8;
  for (;;) {
    if (posicao + 12 > bytes.length) throw new Error('PNG cortado');
    const tamanho = bytes.readUInt32BE(posicao);
    const fim = posicao + 12 + tamanho;
    if (fim > bytes.length) throw new Error('PNG cortado');
    const tipo = bytes.toString('latin1', posicao + 4, posicao + 8);
    const dados = bytes.subarray(posicao + 8, posicao + 8 + tamanho);
    if (crc32(bytes.subarray(posicao + 4, posicao + 8 + tamanho)) !== bytes.readUInt32BE(fim - 4))
      throw new Error(`PNG com o bloco ${tipo} corrompido`);
    const nome = dados.indexOf(0);
    if (tipo === 'zTXt' && nome >= 0) textos.push(inflateSync(dados.subarray(nome + 2)));
    if (tipo === 'iTXt' && nome >= 0 && dados[nome + 1] === 1) {
      const idioma = dados.indexOf(0, nome + 3);
      const traduzido = dados.indexOf(0, idioma + 1);
      textos.push(inflateSync(dados.subarray(traduzido + 1)));
    }
    posicao = fim;
    if (tipo === 'IEND') break;
  }
  if (posicao !== bytes.length) throw new Error('dados depois do fim do PNG');
  return textos;
}

/**
 * https://developers.google.com/speed/webp/docs/riff_container
 * @param {Buffer} bytes
 */
function conferirWebp(bytes) {
  if (bytes.length < 12 || bytes.readUInt32LE(4) + 8 !== bytes.length)
    throw new Error('WebP cortado ou com dados depois do fim');
  for (let posicao = 12; posicao < bytes.length;) {
    if (posicao + 8 > bytes.length) throw new Error('WebP cortado');
    const tamanho = bytes.readUInt32LE(posicao + 4);
    posicao += 8 + tamanho + (tamanho % 2);
    if (posicao > bytes.length) throw new Error('WebP cortado');
  }
  return [];
}

/**
 * As caixas de primeiro nível do HEIF e do AVIF (ISO/IEC 14496-12, 4.2).
 * @param {Buffer} bytes
 */
function conferirBmff(bytes) {
  for (let posicao = 0; posicao < bytes.length;) {
    if (posicao + 8 > bytes.length) throw new Error('imagem cortada');
    let tamanho = bytes.readUInt32BE(posicao);
    if (tamanho === 0) tamanho = bytes.length - posicao;
    if (tamanho === 1) {
      if (posicao + 16 > bytes.length) throw new Error('imagem cortada');
      tamanho = Number(bytes.readBigUInt64BE(posicao + 8));
    }
    if (tamanho < 8 || posicao + tamanho > bytes.length) throw new Error('imagem cortada');
    posicao += tamanho;
  }
  return [];
}

/** @param {Buffer} bytes */
function conferirGif(bytes) {
  if (bytes.at(-1) !== 0x3b) throw new Error('GIF cortado');
  return [];
}

/** @returns {{ load: (bytes: Buffer, opcoes: { expanded: true }) => Etiquetas }} */
function exifReader() {
  return carregar('exifreader');
}

/** @param {Etiquetas} etiquetas */
function temGps(etiquetas) {
  return Object.values(etiquetas).some(
    (grupo) =>
      grupo !== undefined &&
      Object.keys(grupo).some((chave) => /^GPS/i.test(chave) || /^L(?:at|ong)itude$/.test(chave)),
  );
}

/**
 * Se algum bloco "Exif" dos bytes (de uma imagem, ou de um PDF com fotos dentro) tem
 * localização. Um bloco que não dá para ler é um erro.
 * @param {Buffer} bytes
 */
export function localizacaoNosBlocosExif(bytes) {
  for (let i = bytes.indexOf(EXIF); i >= 0; i = bytes.indexOf(EXIF, i + 1)) {
    // Só um bloco com o cabeçalho do TIFF: no HEIF e no AVIF, "Exif" é também o nome do item.
    const tiff = i + EXIF.length;
    if (!comeca(bytes, 'II*\0', tiff) && !comeca(bytes, 'MM\0*', tiff)) continue;
    let etiquetas;
    try {
      etiquetas = exifReader().load(bytes.subarray(tiff), { expanded: true });
    } catch {
      throw new Error('um bloco EXIF que não dá para ler');
    }
    if (temGps(etiquetas)) return true;
  }
  return false;
}

/** @param {string | Buffer} texto */
export function localizacaoNoXmp(texto) {
  return LOCALIZACAO_NO_XMP.test(typeof texto === 'string' ? texto : texto.toString('latin1'));
}

const CONFERIR = {
  jpeg: conferirJpeg,
  png: conferirPng,
  webp: conferirWebp,
  bmff: conferirBmff,
  gif: conferirGif,
};

/**
 * Se a imagem tem localização. Lança um erro se ela não puder ser lida inteira.
 * @param {Buffer} bytes
 * @param {Formato} formato
 */
export function localizacaoNaImagem(bytes, formato) {
  if (formato === 'outro')
    throw new Error('formato que a verificação não lê; use JPEG, PNG, WebP, AVIF, HEIC ou GIF');
  const comprimidos = CONFERIR[formato](bytes);
  let etiquetas;
  try {
    etiquetas = exifReader().load(bytes, { expanded: true });
  } catch (erro) {
    throw new Error(`o ExifReader não leu a imagem: ${erro instanceof Error ? erro.name : erro}`);
  }
  return (
    temGps(etiquetas) ||
    localizacaoNosBlocosExif(bytes) ||
    localizacaoNoXmp(bytes) ||
    comprimidos.some(localizacaoNoXmp)
  );
}
