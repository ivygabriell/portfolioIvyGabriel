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
function operadoresDaLinha(
  linha: string | ItemDaLinha[],
  escrever: (texto: string) => string,
): string {
  if (typeof linha === 'string') return `${escrever(linha)} Tj 0 -20 Td`;
  let x = 0;
  const itens = linha.map((item) => {
    const passo = item.x - x;
    x = item.x;
    return `${passo} 0 Td ${escrever(item.texto)} Tj`;
  });
  return `${itens.join(' ')} ${-x} -20 Td`;
}

/** Uma ação do PDF: um link, ou um script, com o código no lugar ou num fluxo à parte. */
export type Acao =
  | { uri: string }
  | {
      javascript: string;
      fluxo?: boolean;
      /** Com letras dos nomes em #XX (/J#53), que o leitor aceita como /JS. */
      nomesEscapados?: boolean;
    };

/** Comprimido e em hexadecimal; comprimido duas vezes; ou com o nome do filtro à parte. */
type FiltroDosObjetos = 'em hexadecimal' | 'repetido' | 'em outro objeto';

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
  /** O valor preenchido num campo de formulário da primeira página. */
  campoDeFormulario?: string;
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
  /**
   * Um link da primeira página com ações encadeadas: a primeira no /A, e cada outra no /Next
   * da anterior. Com circular, o /Next da última volta para a primeira.
   */
  acoesDoLink?: { acoes: Acao[]; circular?: boolean };
  /** O endereço antigo de um link da primeira página (/PA), que o leitor não segue. */
  linkAnterior?: string;
  /** A ação de quando o documento abre (/OpenAction). */
  abertura?: Acao;
  /** Os títulos do índice, cada item dentro do anterior: o item i fica no nível i + 1. */
  indiceEmNiveis?: string[];
  /** Como os textos fora da página são gravados, com a marca (BOM) da codificação. */
  codificacao?: 'utf-16be' | 'utf-16le' | 'utf-8';
  /**
   * Os objetos que não são fluxos vão num fluxo de objetos, e a tabela num fluxo (PDF 1.5),
   * como muitos programas exportam. O filtro muda como o fluxo de objetos é gravado, em
   * formas que os leitores aceitam. A sobra são os espaços a mais no fim dele, em bytes.
   */
  comprimido?: { filtro?: FiltroDosObjetos; sobra?: number };
  /**
   * Como o texto das páginas é gravado: comprimido (FlateDecode), como os programas exportam,
   * ou legível nos bytes do arquivo. Sem a opção, em hexadecimal.
   */
  textoDasPaginas?: 'comprimido' | 'legível';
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

/** A mesma cadeia entre parênteses, legível nos bytes do arquivo. */
function cadeiaLegivel(texto: string): string {
  return `(${texto.replace(/[()\\]/g, '\\$&')})`;
}

/** O texto como o PDF o guarda: em latin1, ou com a marca da codificação pedida. */
function codificar(texto: string, codificacao: OpcoesDoPdf['codificacao']): Buffer {
  if (codificacao === undefined) return Buffer.from(texto, 'latin1');
  if (codificacao === 'utf-8') return Buffer.from(`\ufeff${texto}`, 'utf8');
  const bytes = Buffer.from(`\ufeff${texto}`, 'utf16le');
  return codificacao === 'utf-16le' ? bytes : bytes.swap16();
}

/**
 * O PDF com os objetos comuns num fluxo de objetos e a tabela num fluxo (ISO 32000-1, 7.5.7
 * e 7.5.8). Os fluxos ficam no corpo do arquivo.
 */
function montarComprimido(
  objetos: Array<Buffer | null>,
  fluxos: Set<number>,
  {
    raiz,
    info,
    filtro,
    sobra = 0,
  }: { raiz: number; info: number; filtro?: FiltroDosObjetos; sobra?: number },
): Buffer {
  const dentro = objetos.map((_, i) => i + 1).filter((numero) => !fluxos.has(numero));
  const corpos = dentro.map((numero) => `${objetos[numero - 1]?.toString('latin1') ?? 'null'}\n`);
  let inicio = 0;
  const cabecalho = `${dentro
    .map((numero, i) => {
      const par = `${numero} ${inicio}`;
      inicio += corpos[i]?.length ?? 0;
      return par;
    })
    .join(' ')}\n`;
  const deflacionado = deflateSync(
    Buffer.concat([Buffer.from(cabecalho + corpos.join(''), 'latin1'), Buffer.alloc(sobra, ' ')]),
  );
  const deObjetos = objetos.length + 1;
  const tabela = objetos.length + 2;
  const doFiltro = objetos.length + 3;
  let dados = deflacionado;
  let nomeDoFiltro = '/FlateDecode';
  if (filtro === 'em hexadecimal') {
    dados = Buffer.from(`${deflacionado.toString('hex')}>`);
    nomeDoFiltro = '[/ASCIIHexDecode /FlateDecode]';
  } else if (filtro === 'repetido') {
    dados = deflateSync(deflacionado);
    nomeDoFiltro = '[/FlateDecode /FlateDecode]';
  } else if (filtro === 'em outro objeto') nomeDoFiltro = `${doFiltro} 0 R`;
  const partes = [Buffer.from('%PDF-1.7\n')];
  let tamanho = partes[0]?.length ?? 0;
  const posicoes = new Map<number, number>();
  const escrever = (numero: number, conteudo: Buffer) => {
    posicoes.set(numero, tamanho);
    const bytes = Buffer.concat([
      Buffer.from(`${numero} 0 obj\n`),
      conteudo,
      Buffer.from('\nendobj\n'),
    ]);
    partes.push(bytes);
    tamanho += bytes.length;
  };
  for (const numero of fluxos) escrever(numero, objetos[numero - 1] ?? Buffer.from('null'));
  escrever(
    deObjetos,
    Buffer.concat([
      Buffer.from(
        `<< /Type /ObjStm /N ${dentro.length} /First ${cabecalho.length} /Filter ${nomeDoFiltro} /Length ${dados.length} >>\nstream\n`,
      ),
      dados,
      Buffer.from('\nendstream'),
    ]),
  );
  escrever(doFiltro, Buffer.from('/FlateDecode'));
  // Uma entrada por objeto: o tipo (1 byte), a posição ou o fluxo (4) e o índice nele (2).
  posicoes.set(tabela, tamanho);
  const entradas = Array.from({ length: doFiltro + 1 }, (_, numero) => {
    const entrada = Buffer.alloc(7);
    const posicao = posicoes.get(numero);
    entrada[0] = numero === 0 ? 0 : posicao === undefined ? 2 : 1;
    entrada.writeUInt32BE(posicao ?? (numero === 0 ? 0 : deObjetos), 1);
    entrada.writeUInt16BE(posicao === undefined && numero ? dentro.indexOf(numero) : 0, 5);
    return entrada;
  });
  const daTabela = tamanho;
  escrever(
    tabela,
    Buffer.concat([
      Buffer.from(
        `<< /Type /XRef /Size ${doFiltro + 1} /W [1 4 2] /Root ${raiz} 0 R /Info ${info} 0 R /ID [${cadeia(ID)} ${cadeia(ID)}] /Length ${entradas.length * 7} >>\nstream\n`,
      ),
      ...entradas,
      Buffer.from('\nendstream'),
    ]),
  );
  partes.push(Buffer.from(`startxref\n${daTabela}\n%%EOF\n`));
  return Buffer.concat(partes);
}

export function criarPdf({
  paginas = [['Ivy Gabriel', 'Full Stack Developer']],
  link,
  comentario,
  campoDeFormulario,
  informacoes = { Title: 'Currículo', CreationDate: "D:20261215103045-03'00'" },
  xmp,
  anexo,
  anexoNaPagina,
  indice,
  indiceLink,
  cifra,
  imagem,
  espacamento,
  acoesDoLink,
  linkAnterior,
  abertura,
  indiceEmNiveis,
  codificacao,
  comprimido,
  textoDasPaginas,
}: OpcoesDoPdf = {}): Buffer {
  const objetos: Array<Buffer | null> = [];
  const fluxos = new Set<number>();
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
    fluxos.add(numero);
    const bytes = cifrar(numero, dados);
    objetos[numero - 1] = Buffer.concat([
      Buffer.from(`<< ${dicionario} /Length ${bytes.length} >>\nstream\n`),
      bytes,
      Buffer.from('\nendstream'),
    ]);
    return numero;
  };
  const textoNoObjeto = (numero: number, texto: string) =>
    cadeia(cifrar(numero, codificar(texto, codificacao)));
  // Cada ação é um objeto, para o /Next poder voltar para uma anterior.
  const gravarAcoes = (acoes: Acao[], circular = false) => {
    const numeros = acoes.map(() => reservar());
    acoes.forEach((acao, i) => {
      const numero = numeros[i] ?? 0;
      const proxima = numeros[i + 1] ?? (circular ? numeros[0] : undefined);
      const next = proxima === undefined ? '' : ` /Next ${proxima} 0 R`;
      if ('uri' in acao) {
        gravar(numero, `<< /S /URI /URI ${textoNoObjeto(numero, acao.uri)}${next} >>`);
        return;
      }
      const [tipo, chave] = acao.nomesEscapados ? ['J#61vaScript', 'J#53'] : ['JavaScript', 'JS'];
      const codigo = acao.fluxo
        ? `${fluxo('', Buffer.from(acao.javascript))} 0 R`
        : textoNoObjeto(numero, acao.javascript);
      gravar(numero, `<< /S /${tipo} /${chave} ${codigo}${next} >>`);
    });
    return numeros[0] ?? 0;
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
    const uri = textoNoObjeto(numero, link);
    anotacoes.push(
      gravar(
        numero,
        `<< /Type /Annot /Subtype /Link /Rect [0 0 9 9] /A << /S /URI /URI ${uri} >> >>`,
      ),
    );
  }
  if (comentario !== undefined) {
    const numero = reservar();
    const texto = textoNoObjeto(numero, comentario);
    anotacoes.push(
      gravar(numero, `<< /Type /Annot /Subtype /Text /Rect [0 0 9 9] /Contents ${texto} >>`),
    );
  }
  if (campoDeFormulario !== undefined) {
    const numero = reservar();
    const valor = textoNoObjeto(numero, campoDeFormulario);
    anotacoes.push(
      gravar(
        numero,
        `<< /Type /Annot /Subtype /Widget /FT /Tx /T (contato) /V ${valor} /Rect [0 0 9 9] >>`,
      ),
    );
  }
  if (acoesDoLink !== undefined) {
    const primeira = gravarAcoes(acoesDoLink.acoes, acoesDoLink.circular);
    anotacoes.push(
      gravar(reservar(), `<< /Type /Annot /Subtype /Link /Rect [0 0 9 9] /A ${primeira} 0 R >>`),
    );
  }
  if (linkAnterior !== undefined) {
    const numero = reservar();
    const uri = textoNoObjeto(numero, linkAnterior);
    anotacoes.push(
      gravar(
        numero,
        `<< /Type /Annot /Subtype /Link /Rect [0 0 9 9] /PA << /S /URI /URI ${uri} >> >>`,
      ),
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
    const escrever = textoDasPaginas === undefined ? cadeia : cadeiaLegivel;
    const texto = linhas.map((linha) => operadoresDaLinha(linha, escrever)).join('\n');
    const operadores = Buffer.from(
      linhas.length
        ? `BT /F1 12 Tf ${espacamento === undefined ? '' : `${espacamento} Tc `}72 700 Td\n${texto}\nET`
        : '0 0 99 99 re f',
    );
    const conteudo =
      textoDasPaginas === 'comprimido'
        ? fluxo('/Filter /FlateDecode', deflateSync(operadores))
        : fluxo('', operadores);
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
    const titulo = textoNoObjeto(item, indice);
    const acao =
      indiceLink === undefined ? '' : ` /A << /S /URI /URI ${textoNoObjeto(item, indiceLink)} >>`;
    gravar(item, `<< /Title ${titulo} /Parent ${raiz} 0 R /Dest [${folhas[0]} 0 R /Fit]${acao} >>`);
    gravar(raiz, `<< /Type /Outlines /First ${item} 0 R /Last ${item} 0 R /Count 1 >>`);
    marcadores = `/Outlines ${raiz} 0 R`;
  }
  if (indiceEmNiveis !== undefined) {
    const raiz = reservar();
    const itens = indiceEmNiveis.map(() => reservar());
    indiceEmNiveis.forEach((titulo, i) => {
      const item = itens[i] ?? 0;
      const filho = itens[i + 1];
      const filhos = filho === undefined ? '' : ` /First ${filho} 0 R /Last ${filho} 0 R /Count 1`;
      gravar(
        item,
        `<< /Title ${textoNoObjeto(item, titulo)} /Parent ${itens[i - 1] ?? raiz} 0 R${filhos} >>`,
      );
    });
    gravar(raiz, `<< /Type /Outlines /First ${itens[0]} 0 R /Last ${itens[0]} 0 R /Count 1 >>`);
    marcadores = `/Outlines ${raiz} 0 R`;
  }
  const aoAbrir = abertura === undefined ? '' : ` /OpenAction ${gravarAcoes([abertura])} 0 R`;
  gravar(
    catalogo,
    `<< /Type /Catalog /Pages ${arvore} 0 R ${metadados} ${nomes} ${marcadores}${aoAbrir} >>`,
  );
  const info = reservar();
  const campos = Object.entries(informacoes).map(
    ([nome, valor]) => `/${nome} ${cadeia(cifrar(info, Buffer.from(valor, 'latin1')))}`,
  );
  gravar(info, `<< ${campos.join(' ')} >>`);
  const usuario = cifra === 'com senha' ? Buffer.alloc(32, 1) : rc4(chaveDoArquivo, PREENCHIMENTO);
  const cifragem = cifra
    ? `/Encrypt << /Filter /Standard /V 1 /R 2 /O ${cadeia(dono)} /U ${cadeia(usuario)} /P -4 >>`
    : '';

  if (comprimido)
    return montarComprimido(objetos, fluxos, {
      raiz: catalogo,
      info,
      ...comprimido,
    });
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
