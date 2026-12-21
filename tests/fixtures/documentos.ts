// PDFs e imagens falsos, gerados em tempo de execução: nenhum documento ou foto de verdade
// entra no repositório (CONSTRAINTS.md, piso). Os arquivos são mínimos, só com o que a
// verificação de dados pessoais lê.
import { createHash } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';

/** Um pedaço de texto desenhado sozinho, na posição x da linha. */
export interface ItemDaLinha {
  texto: string;
  x: number;
}

/** Os operadores de uma linha: o texto e, no fim, a volta para o começo da linha seguinte. */
function operadoresDaLinha(linha: string | ItemDaLinha[]): string {
  if (typeof linha === 'string') return `${cadeia(linha)} Tj 0 -20 Td`;
  let x = 0;
  const itens = linha.map((item) => {
    const passo = item.x - x;
    x = item.x;
    return `${passo} 0 Td ${cadeia(item.texto)} Tj`;
  });
  return `${itens.join(' ')} ${-x} -20 Td`;
}

interface OpcoesDoPdf {
  /**
   * O texto de cada página, por linha. Uma página sem linhas é uma página só de desenho. Uma
   * linha com vários itens é desenhada item a item, na ordem da lista, cada um na posição x
   * (em pontos, a partir do começo da linha): assim o leitor recebe os itens separados.
   */
  paginas?: Array<Array<string | ItemDaLinha[]>>;
  /** O destino de um link na primeira página. */
  link?: string;
  /** O texto de um comentário na primeira página. */
  comentario?: string;
  /** Os campos do dicionário de informações, como Title e Author. */
  informacoes?: Record<string, string>;
  /** O XML dos metadados XMP. */
  xmp?: string;
  /** Um arquivo anexado. */
  anexo?: string;
  /** Um arquivo anexado por uma anotação da primeira página, e não pelo catálogo. */
  anexoNaPagina?: string;
  /** O título de um item do índice (os marcadores do leitor). */
  indice?: string;
  /** O destino de um link no item do índice (só junto com o título). */
  indiceLink?: string;
  /** Cifrado: abre sem senha, ou só com uma senha que ninguém informou. */
  cifra?: 'sem senha' | 'com senha';
  /** Bytes de uma imagem, guardados como estão. */
  imagem?: Buffer;
  /** O espaço extra entre as letras (operador Tc), em unidades de texto. */
  espacamento?: number;
}

// O preenchimento da senha vazia no algoritmo padrão (ISO 32000-1, 7.6.3.3).
const PREENCHIMENTO = Buffer.from(
  '28bf4e5e4e758a4164004e56fffa01082e2e00b6d0683e802f0ca9fe6453697a',
  'hex',
);
const ID = Buffer.from('identificador-01');

function md5(...partes: Buffer[]): Buffer {
  return createHash('md5').update(Buffer.concat(partes)).digest();
}

function rc4(chave: Buffer, dados: Buffer): Buffer {
  const s = Uint8Array.from({ length: 256 }, (_, i) => i);
  const em = (i: number) => s[i & 255] ?? 0;
  const trocar = (i: number, j: number) => ([s[i], s[j]] = [em(j), em(i)]);
  for (let i = 0, j = 0; i < 256; i += 1) {
    j = (j + em(i) + (chave[i % chave.length] ?? 0)) & 255;
    trocar(i, j);
  }
  let i = 0;
  let j = 0;
  return Buffer.from(
    dados.map((byte) => {
      i = (i + 1) & 255;
      j = (j + em(i)) & 255;
      trocar(i, j);
      return byte ^ em(em(i) + em(j));
    }),
  );
}

// Uma cadeia de texto do PDF, em hexadecimal, para não precisar de escapes.
function cadeia(texto: string | Buffer): string {
  return `<${Buffer.from(texto as string, 'latin1').toString('hex')}>`;
}

export function criarPdf({
  paginas = [['Ivy Gabriel', 'Full Stack Developer']],
  link,
  comentario,
  informacoes = { Title: 'Currículo', CreationDate: "D:20261215103045-03'00'" },
  xmp,
  anexo,
  anexoNaPagina,
  indice,
  indiceLink,
  cifra,
  imagem,
  espacamento,
}: OpcoesDoPdf = {}): Buffer {
  const objetos: Array<Buffer | null> = [];
  // Os números começam em 1, e cada objeto é gravado depois que os que ele cita têm número.
  const reservar = () => objetos.push(null);
  const gravar = (numero: number, conteudo: string) => {
    objetos[numero - 1] = Buffer.from(conteudo, 'latin1');
    return numero;
  };
  const dono = Buffer.alloc(32, cifra === 'com senha' ? 7 : 3);
  const permissoes = Buffer.from([0xfc, 0xff, 0xff, 0xff]);
  const chaveDoArquivo = md5(PREENCHIMENTO, dono, permissoes, ID).subarray(0, 5);
  const cifrar = (numero: number, dados: Buffer) =>
    cifra
      ? rc4(
          md5(chaveDoArquivo, Buffer.from([numero & 255, numero >> 8, 0, 0, 0])).subarray(0, 10),
          dados,
        )
      : dados;
  const fluxo = (dicionario: string, dados: Buffer) => {
    const numero = reservar();
    const bytes = cifrar(numero, dados);
    objetos[numero - 1] = Buffer.concat([
      Buffer.from(`<< ${dicionario} /Length ${bytes.length} >>\nstream\n`),
      bytes,
      Buffer.from('\nendstream'),
    ]);
    return numero;
  };

  const catalogo = reservar();
  const arvore = reservar();
  const fonte = gravar(
    reservar(),
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  );
  const anotacoes: number[] = [];
  if (link !== undefined) {
    const numero = reservar();
    const uri = cadeia(cifrar(numero, Buffer.from(link, 'latin1')));
    anotacoes.push(
      gravar(
        numero,
        `<< /Type /Annot /Subtype /Link /Rect [0 0 9 9] /A << /S /URI /URI ${uri} >> >>`,
      ),
    );
  }
  if (comentario !== undefined) {
    const numero = reservar();
    const texto = cadeia(cifrar(numero, Buffer.from(comentario, 'latin1')));
    anotacoes.push(
      gravar(numero, `<< /Type /Annot /Subtype /Text /Rect [0 0 9 9] /Contents ${texto} >>`),
    );
  }
  if (anexoNaPagina !== undefined) {
    const arquivo = fluxo('/Type /EmbeddedFile', Buffer.from(anexoNaPagina));
    anotacoes.push(
      gravar(
        reservar(),
        `<< /Type /Annot /Subtype /FileAttachment /Rect [0 0 9 9] /FS << /Type /Filespec /F (a.txt) /EF << /F ${arquivo} 0 R >> >> >>`,
      ),
    );
  }
  const folhas = paginas.map((linhas, i) => {
    const texto = linhas.map(operadoresDaLinha).join('\n');
    const conteudo = fluxo(
      '',
      Buffer.from(
        linhas.length
          ? `BT /F1 12 Tf ${espacamento === undefined ? '' : `${espacamento} Tc `}72 700 Td\n${texto}\nET`
          : '0 0 99 99 re f',
      ),
    );
    const daPagina = i === 0 && anotacoes.length ? anotacoes.map((n) => `${n} 0 R`).join(' ') : '';
    return gravar(
      reservar(),
      `<< /Type /Page /Parent ${arvore} 0 R /MediaBox [0 0 612 792] /Contents ${conteudo} 0 R /Resources << /Font << /F1 ${fonte} 0 R >> >> /Annots [${daPagina}] >>`,
    );
  });
  gravar(
    arvore,
    `<< /Type /Pages /Kids [${folhas.map((n) => `${n} 0 R`).join(' ')}] /Count ${folhas.length} >>`,
  );
  const metadados =
    xmp === undefined
      ? ''
      : `/Metadata ${fluxo('/Type /Metadata /Subtype /XML', Buffer.from(xmp))} 0 R`;
  let nomes = '';
  if (anexo !== undefined) {
    const arquivo = fluxo('/Type /EmbeddedFile', Buffer.from(anexo));
    nomes = `/Names << /EmbeddedFiles << /Names [(a.txt) << /Type /Filespec /F (a.txt) /EF << /F ${arquivo} 0 R >> >>] >> >>`;
  }
  if (imagem) fluxo('/Type /XObject /Subtype /Image /Width 8 /Height 8 /Filter /DCTDecode', imagem);
  let marcadores = '';
  if (indice !== undefined) {
    const raiz = reservar();
    const item = reservar();
    const titulo = cadeia(cifrar(item, Buffer.from(indice, 'latin1')));
    const acao =
      indiceLink === undefined
        ? ''
        : ` /A << /S /URI /URI ${cadeia(cifrar(item, Buffer.from(indiceLink, 'latin1')))} >>`;
    gravar(item, `<< /Title ${titulo} /Parent ${raiz} 0 R /Dest [${folhas[0]} 0 R /Fit]${acao} >>`);
    gravar(raiz, `<< /Type /Outlines /First ${item} 0 R /Last ${item} 0 R /Count 1 >>`);
    marcadores = `/Outlines ${raiz} 0 R`;
  }
  gravar(catalogo, `<< /Type /Catalog /Pages ${arvore} 0 R ${metadados} ${nomes} ${marcadores} >>`);
  const info = reservar();
  const campos = Object.entries(informacoes).map(
    ([nome, valor]) => `/${nome} ${cadeia(cifrar(info, Buffer.from(valor, 'latin1')))}`,
  );
  gravar(info, `<< ${campos.join(' ')} >>`);
  const usuario = cifra === 'com senha' ? Buffer.alloc(32, 1) : rc4(chaveDoArquivo, PREENCHIMENTO);
  const cifragem = cifra
    ? `/Encrypt << /Filter /Standard /V 1 /R 2 /O ${cadeia(dono)} /U ${cadeia(usuario)} /P -4 >>`
    : '';

  const partes = [Buffer.from('%PDF-1.7\n')];
  let tamanho = partes[0]?.length ?? 0;
  const posicoes = objetos.map((conteudo, i) => {
    const posicao = tamanho;
    const bytes = Buffer.concat([
      Buffer.from(`${i + 1} 0 obj\n`),
      conteudo ?? Buffer.from('null'),
      Buffer.from('\nendobj\n'),
    ]);
    partes.push(bytes);
    tamanho += bytes.length;
    return `${String(posicao).padStart(10, '0')} 00000 n \n`;
  });
  const total = objetos.length + 1;
  partes.push(
    Buffer.from(
      `xref\n0 ${total}\n0000000000 65535 f \n${posicoes.join('')}trailer\n<< /Size ${total} /Root ${catalogo} 0 R /Info ${info} 0 R /ID [${cadeia(ID)} ${cadeia(ID)}] ${cifragem} >>\nstartxref\n${tamanho}\n%%EOF\n`,
    ),
  );
  return Buffer.concat(partes);
}

// O PDF salvo por cima (revisão incremental): uma seção nova no fim troca o conteúdo da
// primeira página pelas linhas pedidas e aponta para a anterior com /Prev. Os leitores
// mostram só a revisão nova; a antiga continua no arquivo.
export function salvarPorCima(pdf: Buffer, linhas: string[]): Buffer {
  const texto = pdf.toString('latin1');
  const anterior = Number(/startxref\n([0-9]+)/.exec(texto)?.[1]);
  const total = Number(/\/Size ([0-9]+)/.exec(texto)?.[1]);
  const raiz = /\/Root ([0-9]+ 0 R)/.exec(texto)?.[1] ?? '';
  const numero = Number(/\/Contents ([0-9]+) 0 R/.exec(texto)?.[1]);
  const dados = `BT /F1 12 Tf 72 700 Td\n${linhas.map((l) => `${cadeia(l)} Tj 0 -20 Td`).join('\n')}\nET`;
  const objeto = `${numero} 0 obj\n<< /Length ${dados.length} >>\nstream\n${dados}\nendstream\nendobj\n`;
  const xref = pdf.length + objeto.length;
  const fim = `xref\n${numero} 1\n${String(pdf.length).padStart(10, '0')} 00000 n \ntrailer\n<< /Size ${total} /Root ${raiz} /Prev ${anterior} >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.concat([pdf, Buffer.from(objeto + fim, 'latin1')]);
}

// Um bloco EXIF (TIFF, big-endian) com a localização 1° 2' 3" N, 4° 5' 6" E, ou só com o
// nome da câmera. https://www.cipa.jp/std/documents/e/DC-008-Translation-2023-E.pdf
export function criarExif({ comLocalizacao }: { comLocalizacao: boolean }): Buffer {
  const u16 = (n: number) => Buffer.from([n >> 8, n & 255]);
  const u32 = (n: number) => Buffer.from([n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255]);
  const entrada = (codigo: number, tipo: number, quantos: number, valor: Buffer) =>
    Buffer.concat([u16(codigo), u16(tipo), u32(quantos), valor]);
  const ifd = (...entradas: Buffer[]) => Buffer.concat([u16(entradas.length), ...entradas, u32(0)]);
  const cabecalho = Buffer.concat([Buffer.from('MM'), u16(42), u32(8)]);
  if (!comLocalizacao)
    return Buffer.concat([cabecalho, ifd(entrada(0x010f, 2, 4, Buffer.from('Cam\0')))]);
  // Cabeçalho (8), IFD0 com uma entrada (18), IFD do GPS com quatro (54), os graus (48).
  const graus = [1, 2, 3, 4, 5, 6].map((n) => Buffer.concat([u32(n), u32(1)]));
  return Buffer.concat([
    cabecalho,
    ifd(entrada(0x8825, 4, 1, u32(26))),
    ifd(
      entrada(1, 2, 2, Buffer.from('N\0\0\0')),
      entrada(2, 5, 3, u32(80)),
      entrada(3, 2, 2, Buffer.from('E\0\0\0')),
      entrada(4, 5, 3, u32(104)),
    ),
    ...graus,
  ]);
}

function xmpCom(propriedades: string): string {
  return `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description ${propriedades}/></rdf:RDF></x:xmpmeta>`;
}

export const XMP_COM_LOCALIZACAO = xmpCom(
  'xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GPSLatitude="1,2N" exif:GPSLongitude="4,5E"',
);
// Outras formas de dizer onde a foto foi feita, sem coordenadas.
export const XMPS_COM_LUGAR: Array<[string, string]> = [
  [
    'a cidade do Photoshop',
    xmpCom('xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" photoshop:City="Cidade"'),
  ],
  [
    'o estado do Photoshop',
    xmpCom('xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" photoshop:State="Estado"'),
  ],
  [
    'o país do Photoshop',
    xmpCom('xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/" photoshop:Country="País"'),
  ],
  [
    'o local do IPTC',
    xmpCom(
      'xmlns:Iptc4xmpCore="http://iptc.org/std/Iptc4xmpCore/1.0/xmlns/" Iptc4xmpCore:Location="Bairro"',
    ),
  ],
  [
    'o GPS com outras maiúsculas',
    xmpCom('xmlns:exif="http://ns.adobe.com/exif/1.0/" exif:GpsLatitude="1,2N"'),
  ],
];

interface Metadados {
  exif?: Buffer;
  xmp?: string;
}

interface OpcoesDoJpeg extends Metadados {
  /** Campos do IPTC (o número do campo do registro 2 e o valor), num bloco do Photoshop. */
  iptc?: Array<[number, string]>;
}

export function criarJpeg({ exif, xmp, iptc }: OpcoesDoJpeg = {}): Buffer {
  const segmento = (marca: number, dados: Buffer) =>
    Buffer.concat([
      Buffer.from([0xff, marca, (dados.length + 2) >> 8, (dados.length + 2) & 255]),
      dados,
    ]);
  // https://www.iptc.org/std/IIM/4.2/specification/IIMV4.2.pdf, e o recurso 0x0404 do Photoshop.
  const campos = Buffer.concat(
    (iptc ?? []).map(([numero, valor]) =>
      Buffer.concat([Buffer.from([0x1c, 2, numero, 0, valor.length]), Buffer.from(valor)]),
    ),
  );
  const recurso = Buffer.concat([
    Buffer.from('Photoshop 3.0\0' + '8BIM'),
    Buffer.from([4, 4, 0, 0, 0, 0, 0, campos.length]),
    campos,
    Buffer.alloc(campos.length % 2),
  ]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    ...(exif ? [segmento(0xe1, Buffer.concat([Buffer.from('Exif\0\0'), exif]))] : []),
    ...(xmp ? [segmento(0xe1, Buffer.from(`http://ns.adobe.com/xap/1.0/\0${xmp}`))] : []),
    ...(iptc ? [segmento(0xed, recurso)] : []),
    segmento(0xc0, Buffer.from([8, 0, 8, 0, 8, 1, 1, 0x11, 0])),
    segmento(0xda, Buffer.from([1, 1, 0, 0, 63, 0])),
    Buffer.from([0x00, 0xff, 0xd9]),
  ]);
}

interface OpcoesDoPng extends Metadados {
  /** O bloco do XMP: zTXt (o padrão) ou iTXt, comprimido nos dois. */
  blocoDoXmp?: 'zTXt' | 'iTXt';
  /** O EXIF como perfil cru, em hexadecimal, como o ImageMagick grava, em vez do eXIf. */
  perfilCru?: 'tEXt' | 'zTXt';
  /** Um bloco zTXt que, descomprimido, tem esse tamanho em bytes. */
  descomprimido?: number;
}

export function criarPng({
  exif,
  xmp,
  blocoDoXmp = 'zTXt',
  perfilCru,
  descomprimido,
}: OpcoesDoPng = {}): Buffer {
  const bloco = (tipo: string, dados: Buffer) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const saida = Buffer.alloc(corpo.length + 8);
    saida.writeUInt32BE(dados.length, 0);
    corpo.copy(saida, 4);
    saida.writeUInt32BE(crc32(corpo), corpo.length + 4);
    return saida;
  };
  // https://www.w3.org/TR/png-3/#11zTXt e #11iTXt: palavra, zero, método e o texto comprimido.
  const comprimido = (tipo: 'zTXt' | 'iTXt', palavra: string, texto: Buffer) =>
    bloco(
      tipo,
      Buffer.concat([
        Buffer.from(`${palavra}\0`),
        Buffer.from(tipo === 'iTXt' ? [1, 0, 0, 0] : [0]),
        deflateSync(texto),
      ]),
    );
  const blocos: Buffer[] = [];
  if (xmp) blocos.push(comprimido(blocoDoXmp, 'XML:com.adobe.xmp', Buffer.from(xmp)));
  if (descomprimido) blocos.push(comprimido('zTXt', 'Comment', Buffer.alloc(descomprimido)));
  if (exif && perfilCru) {
    const hex = Buffer.concat([Buffer.from('Exif\0\0'), exif]).toString('hex');
    const linhas = hex.match(/.{1,72}/g)?.join('\n') ?? '';
    const perfil = Buffer.from(`\nexif\n${String(hex.length / 2).padStart(8)}\n${linhas}\n`);
    blocos.push(
      perfilCru === 'zTXt'
        ? comprimido('zTXt', 'Raw profile type exif', perfil)
        : bloco('tEXt', Buffer.concat([Buffer.from('Raw profile type exif\0'), perfil])),
    );
  }
  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    bloco('IHDR', Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 0, 0, 0, 0])),
    ...blocos,
    bloco('IDAT', deflateSync(Buffer.from([0, 0]))),
    // Depois da imagem, que é onde alguns programas o guardam.
    ...(exif && !perfilCru ? [bloco('eXIf', exif)] : []),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

// https://www.w3.org/Graphics/GIF/spec-gif89a.txt. O XMP vai numa extensão de aplicação, em
// sub-blocos de até 255 bytes.
export function criarGif({ xmp }: Metadados = {}): Buffer {
  const subBlocos = (dados: Buffer) =>
    Buffer.concat([
      ...(dados.toString('latin1').match(/[\s\S]{1,255}/g) ?? []).map((parte) =>
        Buffer.concat([Buffer.from([parte.length]), Buffer.from(parte, 'latin1')]),
      ),
      Buffer.from([0]),
    ]);
  return Buffer.concat([
    Buffer.from('GIF89a'),
    Buffer.from([1, 0, 1, 0, 0, 0, 0]),
    ...(xmp
      ? [Buffer.from([0x21, 0xff, 11]), Buffer.from('XMP DataXMP'), subBlocos(Buffer.from(xmp))]
      : []),
    Buffer.from([0x2c, 0, 0, 0, 0, 1, 0, 1, 0, 0]),
    Buffer.from([2, 2, 0x4c, 0x01, 0]),
    Buffer.from([0x3b]),
  ]);
}

export function criarWebp({ exif, xmp }: Metadados = {}): Buffer {
  const bloco = (tipo: string, dados: Buffer) => {
    const cabeca = Buffer.alloc(8);
    cabeca.write(tipo);
    cabeca.writeUInt32LE(dados.length, 4);
    return Buffer.concat([cabeca, dados, Buffer.alloc(dados.length % 2)]);
  };
  const sinais = (exif ? 8 : 0) | (xmp ? 4 : 0);
  return bloco(
    'RIFF',
    Buffer.concat([
      Buffer.from('WEBP'),
      bloco('VP8X', Buffer.from([sinais, 0, 0, 0, 0, 0, 0, 0, 0, 0])),
      bloco('VP8L', Buffer.from([0x2f, 0, 0, 0, 0, 0])),
      ...(exif ? [bloco('EXIF', exif)] : []),
      ...(xmp ? [bloco('XMP ', Buffer.from(xmp))] : []),
    ]),
  );
}

// O AVIF e o HEIC são caixas do ISO/IEC 14496-12, e só a marca do ftyp muda.
function criarBmff(marcaDoArquivo: string, { exif }: Metadados = {}): Buffer {
  const u16 = (n: number) => Buffer.from([n >> 8, n & 255]);
  const u32 = (n: number) => Buffer.concat([u16(n >>> 16), u16(n & 0xffff)]);
  const caixa = (tipo: string, ...dados: Buffer[]) => {
    const corpo = Buffer.concat(dados);
    return Buffer.concat([u32(corpo.length + 8), Buffer.from(tipo), corpo]);
  };
  const versao = (n: number) => Buffer.from([n, 0, 0, 0]);
  const item = (numero: number, tipo: string) =>
    caixa('infe', versao(2), u16(numero), u16(0), Buffer.from(`${tipo}\0`));
  // O item do EXIF começa com a posição do TIFF dentro dele (ISO/IEC 23008-12, A.2.1).
  const dados = [Buffer.from([0x12, 0]), ...(exif ? [Buffer.concat([u32(0), exif])] : [])];
  const marca = caixa(
    'ftyp',
    Buffer.from(marcaDoArquivo),
    u32(0),
    Buffer.from(`${marcaDoArquivo}mif1miaf`),
  );
  const meta = (inicio: number) => {
    let posicao = inicio;
    const extensoes = dados.map((bytes, i) => {
      const local = Buffer.concat([u16(i + 1), u16(0), u16(1), u32(posicao), u32(bytes.length)]);
      posicao += bytes.length;
      return local;
    });
    return caixa(
      'meta',
      versao(0),
      caixa('hdlr', versao(0), u32(0), Buffer.from('pict'), Buffer.alloc(13)),
      caixa('pitm', versao(0), u16(1)),
      caixa('iloc', versao(0), Buffer.from([0x44, 0]), u16(dados.length), ...extensoes),
      caixa(
        'iinf',
        versao(0),
        u16(dados.length),
        item(1, 'av01'),
        ...(exif ? [item(2, 'Exif')] : []),
      ),
      caixa('iprp', caixa('ipco', caixa('ispe', versao(0), u32(8), u32(8)))),
    );
  };
  const tamanhoDoMeta = meta(0).length;
  return Buffer.concat([marca, meta(marca.length + tamanhoDoMeta + 8), caixa('mdat', ...dados)]);
}

export function criarAvif(metadados: Metadados = {}): Buffer {
  return criarBmff('avif', metadados);
}

export function criarHeic(metadados: Metadados = {}): Buffer {
  return criarBmff('heic', metadados);
}
