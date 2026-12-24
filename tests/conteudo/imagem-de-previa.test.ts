// A imagem de prévia do link (R-07): o PNG que o npm run imagem-de-previa grava traz, num campo
// de texto, o que está desenhado nele. Aqui se prova que ele é do conteúdo de agora, e que o
// build recusa um arquivo que não veio do comando.
import {
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crc32, deflateSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  comTextos,
  gravarImagem,
  lerImagensDaPrevia,
  lerPng,
} from '../../scripts/png-da-previa.mjs';
import { carregarConteudo } from '../../src/conteudo/ler';
import { textoGuardado } from '../../src/previa/textos';

const ASSINATURA = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function bloco(tipo: string, dados: Buffer): Buffer {
  const corpo = Buffer.concat([Buffer.from(tipo, 'latin1'), dados]);
  const tamanho = Buffer.alloc(4);
  tamanho.writeUInt32BE(dados.length);
  const soma = Buffer.alloc(4);
  soma.writeUInt32BE(crc32(corpo));
  return Buffer.concat([tamanho, corpo, soma]);
}

/** Um PNG de uma cor só, como o de um navegador, com os blocos extras pedidos. */
function criarPng({ largura = 1200, altura = 630, extras = [] as Buffer[] } = {}): Buffer {
  const cabecalho = Buffer.alloc(13);
  cabecalho.writeUInt32BE(largura, 0);
  cabecalho.writeUInt32BE(altura, 4);
  cabecalho.set([8, 0, 0, 0, 0], 8);
  const linhas = Buffer.alloc((largura + 1) * altura);
  return Buffer.concat([
    ASSINATURA,
    bloco('IHDR', cabecalho),
    ...extras,
    bloco('IDAT', deflateSync(linhas)),
    bloco('IEND', Buffer.alloc(0)),
  ]);
}

const FIM = bloco('IEND', Buffer.alloc(0));

/** Um arquivo como o do comando, com os blocos dados entre a assinatura e o fim. */
const montar = (...blocos: Buffer[]) =>
  Buffer.concat([ASSINATURA, ...blocos, bloco('IDAT', Buffer.alloc(1)), FIM]);

const CABECALHO = bloco('IHDR', Buffer.alloc(13));
const CAMPO = bloco('iTXt', Buffer.from('Description\0\0\0\0\0a', 'latin1'));
const OUTRO_CAMPO = bloco('iTXt', Buffer.from('Comment\0\0\0\0\0a', 'latin1'));
const CABECALHO_CURTO = bloco('IHDR', Buffer.alloc(8));
const SEM_DESENHO = comTextos(Buffer.concat([ASSINATURA, CABECALHO, FIM]), 'a');

/** Troca um byte no meio do desenho, sem refazer a soma do bloco. */
function danificar(png: Buffer): Buffer {
  const copia = Buffer.from(png);
  const meio = copia.indexOf('IDAT') + 20;
  copia.writeUInt8(copia.readUInt8(meio) ^ 0xff, meio);
  return copia;
}

const DATA = bloco('tEXt', Buffer.from('date:create\x002026-12-23T10:00:00', 'latin1'));

describe('o campo de texto do PNG', () => {
  it('guarda o texto com acento e as medidas', () => {
    expect(lerPng(comTextos(criarPng(), 'Júnior · foco\nem "crédito"'))).toEqual({
      largura: 1200,
      altura: 630,
      textos: 'Júnior · foco\nem "crédito"',
    });
  });

  it('gravar tira todo outro metadado, como a data', () => {
    const limpo = comTextos(criarPng({ extras: [DATA] }), 'a');

    expect(limpo.includes('date:create')).toBe(false);
    expect(lerPng(limpo).textos).toBe('a');
  });

  it('gravar de novo troca o texto, em vez de somar outro', () => {
    expect(comTextos(comTextos(criarPng(), 'velho'), 'novo')).toEqual(
      comTextos(criarPng(), 'novo'),
    );
  });

  it.each([
    ['que não é um PNG', Buffer.from('GIF89a'), 'não é um PNG'],
    ['sem o campo', criarPng(), 'não traz o campo de texto'],
    ['cortado', comTextos(criarPng(), 'a').subarray(0, -20), 'está cortado'],
    ['com um metadado a mais', juntar(comTextos(criarPng(), 'a'), DATA), 'bloco tEXt'],
    ['com algo depois do fim', Buffer.concat([comTextos(criarPng(), 'a'), DATA]), 'depois do fim'],
    ['com outro cabeçalho', juntar(comTextos(criarPng(), 'a'), CABECALHO), 'bloco IHDR'],
    ['sem o desenho', SEM_DESENHO, 'não tem o desenho'],
    ['cortado no fim de um bloco', comTextos(criarPng(), 'a').subarray(0, -12), 'está cortado'],
    [
      'com dados no bloco do fim',
      Buffer.concat([
        ASSINATURA,
        CABECALHO,
        CAMPO,
        bloco('IDAT', Buffer.alloc(1)),
        bloco('IEND', Buffer.from('escondido')),
      ]),
      'tem dados no bloco do fim',
    ],
    ['com um segundo campo de texto', montar(CABECALHO, CAMPO, CAMPO), 'bloco iTXt'],
    ['com outro campo de texto', montar(CABECALHO, OUTRO_CAMPO), 'não traz o campo de texto'],
    ['que não começa pelo cabeçalho', montar(CAMPO, CAMPO), 'não tem o cabeçalho'],
    ['com o cabeçalho curto', montar(CABECALHO_CURTO, CAMPO), 'não tem o cabeçalho'],
    ['com o desenho danificado', danificar(comTextos(criarPng(), 'a')), 'está danificado'],
  ])('ler recusa um arquivo %s', (_caso, bytes, motivo) => {
    expect(() => lerPng(bytes)).toThrow(motivo);
  });

  it('controle: aceita o arquivo montado com os blocos certos', () => {
    expect(lerPng(montar(CABECALHO, CAMPO))).toEqual({ largura: 0, altura: 0, textos: 'a' });
  });

  it('gravar recusa uma imagem sem nenhum bloco do desenho', () => {
    expect(() => comTextos(Buffer.concat([ASSINATURA, FIM]), 'a')).toThrow('não tem o cabeçalho');
  });
});

/** Põe um bloco logo antes do IEND, que ocupa os 12 últimos bytes. */
function juntar(png: Buffer, extra: Buffer): Buffer {
  return Buffer.concat([png.subarray(0, -12), extra, png.subarray(-12)]);
}

describe('as imagens que o build acha', () => {
  let raiz: string;
  const gravar = (nome: string, bytes: Buffer) =>
    writeFileSync(join(raiz, 'public/midia', nome), bytes);

  beforeEach(() => {
    raiz = mkdtempSync(join(tmpdir(), 'previa-'));
    mkdirSync(join(raiz, 'public/midia'), { recursive: true });
  });

  afterEach(() => rmSync(raiz, { recursive: true, force: true }));

  it('traz só o idioma que tem a imagem, com o endereço, as medidas e o texto', () => {
    gravar('previa-en.png', comTextos(criarPng(), 'a'));

    expect(lerImagensDaPrevia(raiz)).toEqual({
      en: { endereco: '/midia/previa-en.png', largura: 1200, altura: 630, textos: 'a' },
    });
  });

  it('sem a pasta, não há imagem, e não é erro', () => {
    rmSync(join(raiz, 'public'), { recursive: true });

    expect(lerImagensDaPrevia(raiz)).toEqual({});
  });

  it('recusa outra altura', () => {
    gravar('previa-pt.png', comTextos(criarPng({ altura: 600 }), 'a'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('mede 1200 × 600, e não 1200 × 630');
  });

  it('recusa outra medida, dizendo o arquivo e o comando', () => {
    gravar('previa-pt.png', comTextos(criarPng({ largura: 1000 }), 'a'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow(
      'public/midia/previa-pt.png: mede 1000 × 630, e não 1200 × 630. Rode npm run imagem-de-previa.',
    );
  });

  it('recusa mais de 300 KB, que o WhatsApp costuma não mostrar', () => {
    gravar('previa-pt.png', comTextos(criarPng(), 'a'.repeat(300 * 1024)));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('passa de 300 KB');
  });

  it('aceita uma imagem de 300 KB exatos', () => {
    const semTexto = comTextos(criarPng(), '').length;
    gravar('previa-pt.png', comTextos(criarPng(), 'a'.repeat(300 * 1024 - semTexto)));

    expect(lstatSync(join(raiz, 'public/midia/previa-pt.png')).size).toBe(300 * 1024);
    expect(lerImagensDaPrevia(raiz).pt?.largura).toBe(1200);
  });

  it('recusa uma pasta no lugar da imagem', () => {
    mkdirSync(join(raiz, 'public/midia/previa-pt.png'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('não é um arquivo comum');
  });

  it('recusa um link simbólico', () => {
    gravar('outra.png', comTextos(criarPng(), 'a'));
    symlinkSync('outra.png', join(raiz, 'public/midia/previa-pt.png'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('não é um arquivo comum');
  });

  it('recusa a pasta que é um link simbólico, ao ler e ao gravar', () => {
    renameSync(join(raiz, 'public/midia'), join(raiz, 'fora'));
    symlinkSync('../fora', join(raiz, 'public/midia'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('sem link simbólico no caminho');
    expect(() => gravarImagem(raiz, 'pt', comTextos(criarPng(), 'a'))).toThrow(
      'sem link simbólico no caminho',
    );
  });

  it('recusa public/ como link simbólico, com a pasta das imagens dentro', () => {
    renameSync(join(raiz, 'public'), join(raiz, 'fora'));
    symlinkSync('fora', join(raiz, 'public'));

    expect(() => lerImagensDaPrevia(raiz)).toThrow('sem link simbólico no caminho');
  });

  it('gravar recusa public/ como link simbólico, mesmo sem a pasta das imagens', () => {
    rmSync(join(raiz, 'public'), { recursive: true });
    mkdirSync(join(raiz, 'fora'));
    symlinkSync('fora', join(raiz, 'public'));

    expect(() => gravarImagem(raiz, 'pt', comTextos(criarPng(), 'a'))).toThrow(
      'sem link simbólico no caminho',
    );
    expect(readdirSync(join(raiz, 'fora'))).toEqual([]);
  });

  it('gravar troca o link simbólico pelo arquivo, sem escrever no destino dele', () => {
    writeFileSync(join(raiz, 'alheio.txt'), 'de outra pessoa');
    symlinkSync('../../alheio.txt', join(raiz, 'public/midia/previa-pt.png'));

    gravarImagem(raiz, 'pt', comTextos(criarPng(), 'a'));

    expect(readFileSync(join(raiz, 'alheio.txt'), 'utf8')).toBe('de outra pessoa');
    expect(lstatSync(join(raiz, 'public/midia/previa-pt.png')).isFile()).toBe(true);
    expect(lerImagensDaPrevia(raiz).pt?.textos).toBe('a');
  });

  it('gravar cria a pasta que falta e troca a imagem velha', () => {
    rmSync(join(raiz, 'public'), { recursive: true });

    gravarImagem(raiz, 'pt', comTextos(criarPng(), 'velha'));
    gravarImagem(raiz, 'pt', comTextos(criarPng(), 'nova'));

    expect(lerImagensDaPrevia(raiz).pt?.textos).toBe('nova');
  });
});

describe('as imagens do repositório', () => {
  it.each(['pt', 'en'] as const)('a de %s é a do conteúdo de agora', async (idioma) => {
    const conteudo = await carregarConteudo(process.cwd(), 'conteudo', 'previa');
    if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));

    expect(
      lerImagensDaPrevia(process.cwd())[idioma]?.textos,
      'A imagem falta ou não é do conteúdo de agora: rode npm run imagem-de-previa.',
    ).toBe(textoGuardado(conteudo.valor.site.topo, idioma));
  });

  it('as duas são desenhos diferentes', () => {
    // Só do desenho em diante: o campo de texto, que vem antes, já é diferente.
    const [pt, en] = ['pt', 'en'].map((idioma) => {
      const png = readFileSync(`public/midia/previa-${idioma}.png`);
      return png.subarray(png.indexOf('IDAT')).toString('base64');
    });

    expect(pt).not.toBe(en);
  });
});
