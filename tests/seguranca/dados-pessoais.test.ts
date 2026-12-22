// Prova da linha "Sem telefone nem dado pessoal" do CONSTRAINTS.md, no scripts/dados-pessoais.mjs:
// - telefone, CPF, tel:, wa.me e e-mail fora da lista no HTML do dist/, no conteúdo e no
//   texto, nos links e nos metadados dos PDFs, e localização nas imagens, são acusados;
// - períodos, links de certificado e as datas do PDF não são;
// - um PDF ou uma imagem que não dá para ler falha, e nunca passa em silêncio;
// - no histórico, o que já foi apagado também é acusado.
// Os arquivos vêm de tests/fixtures/, gerados na hora. Cada grupo de casos roda o script uma
// vez, com um arquivo por caso, e cada caso confere a linha do seu arquivo: assim o teste
// cabe nos 90 s do fim da tarefa. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  truncateSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  CPF_EM_HOST_FORA_DA_LISTA,
  dadosNaLinha,
} from '../../scripts/regras-de-dados-pessoais.mjs';
import { TELEFONE_EM_HOST_FORA_DA_LISTA } from '../../scripts/regras-do-piso.mjs';
import {
  CAMINHOS_COM_NUMERO,
  EMAIL_DO_GIT_DE_TESTE,
  EMAIL_FORA_DA_LISTA,
  EMAIL_RESERVADO,
  IDS_DE_CERTIFICADO_FORA_DO_ENDERECO,
  LINK_WHATSAPP,
  OUTRAS_DATAS,
  PERIODOS,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TELEFONES_COM_TRACO_TIPOGRAFICO,
  TELEFONES_DA_REVISAO,
} from '../fixtures/contato';
import {
  criarAvif,
  criarExif,
  criarGif,
  criarHeic,
  criarJpeg,
  criarPdf,
  criarPng,
  criarWebp,
  salvarPorCima,
  XMP_COM_LOCALIZACAO,
  XMPS_COM_LUGAR,
} from '../fixtures/documentos';
import {
  CELULAR_SEM_DDD,
  CELULAR_SEM_DDD_COM_PONTO,
  CPF_COM_ESPACOS,
  CPF_COM_HIFENS,
  CPF_FORMATADO,
  CPF_FORMATADO_COM_VERIFICADORES_ERRADOS,
  CPF_SO_DIGITOS,
  comVerificadorErrado,
  DECIMAL_COM_CELULAR,
  espacarDigitos,
  FAIXAS_NUMERICAS,
  FIXO_SEM_DDD,
  FIXO_SEM_DDD_COM_ESPACO,
  FIXO_SEM_DDD_COM_PONTO,
  formatarComoCpf,
  formatarComSeparadores,
  idsComFormaDeCpf,
  ONZE_DIGITOS_QUE_NAO_SAO_CPF,
} from '../fixtures/pessoais';

const SCRIPT = resolve('scripts/dados-pessoais.mjs');
const COM_LOCALIZACAO = criarExif({ comLocalizacao: true });
const SO_A_CAMERA = criarExif({ comLocalizacao: false });
const CURRICULO = 'public/curriculo/ivy-pt.pdf';
const TEMPO_DE_UM_GRUPO = 60_000;
const pastas: string[] = [];

type Arquivos = Record<string, string | Buffer>;
interface Resultado {
  codigo: number | null;
  saida: string;
}

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

function escrever(raiz: string, arquivos: Arquivos): void {
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
}

function commitar(raiz: string, mensagem: string): void {
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', mensagem);
}

function pagina(corpo: string): string {
  return `<!doctype html><html lang="pt-BR"><head><title>Ivy Gabriel</title></head><body><main>${corpo}</main></body></html>`;
}

// Um repositório na branch "trabalho", com uma página no dist/, que o Git não rastreia.
function repositorio(arquivos: Arquivos = {}): string {
  const raiz = mkdtempSync(join(tmpdir(), 'dados-pessoais-'));
  pastas.push(raiz);
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  escrever(raiz, {
    '.gitignore': 'node_modules\ndist/\n',
    'dist/index.html': pagina('<p>Olá</p>'),
  });
  git(raiz, 'init', '-q', '-b', 'base');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  commitar(raiz, 'início');
  git(raiz, 'switch', '-qc', 'trabalho');
  escrever(raiz, arquivos);
  return raiz;
}

function rodar(raiz: string, ...args: string[]): Resultado {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function conferir(arquivos: Arquivos): Resultado {
  return rodar(repositorio(arquivos));
}

// Roda o script uma vez, antes dos casos do grupo, e devolve o resultado para eles.
function rodarAntes(arquivos: () => Arquivos): () => Resultado {
  let resultado: Resultado = { codigo: null, saida: '' };
  beforeAll(() => {
    resultado = conferir(arquivos());
  }, TEMPO_DE_UM_GRUPO);
  return () => resultado;
}

// A linha da saída que fala do arquivo, para conferir o motivo dela.
function linhaDe(saida: string, arquivo: string): string {
  return saida.split('\n').find((linha) => linha.includes(`${arquivo}:`)) ?? '';
}

// O PDF com um trecho trocado, sem corrigir as posições: o pdfjs-dist refaz a tabela.
function trocarNoPdf(
  pdf: Buffer,
  trecho: string | RegExp,
  novo: string | ((achado: string) => string),
): Buffer {
  const texto = pdf.toString('latin1');
  const trocado = texto.replace(trecho, (achado) =>
    typeof novo === 'string' ? novo : novo(achado),
  );
  if (trocado === texto) throw new Error(`o PDF não tem ${String(trecho)}`);
  return Buffer.from(trocado, 'latin1');
}

function pdfComLinhas(...linhas: string[]): Buffer {
  return criarPdf({ paginas: [['Ivy Gabriel', ...linhas]] });
}

afterAll(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('HTML do dist/ e conteúdo: o que viola', () => {
  const NO_TEXTO: Array<[string, string]> = [
    ['telefone-br', TELEFONE_FORMATADO],
    ['telefone-e164', TELEFONE_E164],
    ['email-fora-da-lista', EMAIL_FORA_DA_LISTA],
    ['cpf', CPF_FORMATADO],
    ['cpf', CPF_SO_DIGITOS],
    ['cpf', CPF_COM_ESPACOS],
    ['cpf', CPF_COM_HIFENS],
    ['cpf', CPF_FORMATADO_COM_VERIFICADORES_ERRADOS],
    ['celular-sem-ddd', CELULAR_SEM_DDD],
    ['celular-sem-ddd', CELULAR_SEM_DDD_COM_PONTO],
    ['fixo-sem-ddd', FIXO_SEM_DDD],
    ['fixo-sem-ddd', FIXO_SEM_DDD_COM_PONTO],
  ];
  // Elementos vizinhos: o navegador cola o texto deles, ou põe cada um numa linha.
  const ELEMENTOS = ['span', 'b', 'legend', 'menu', 'hgroup', 'search', 'label', 'output'];
  // Caracteres invisíveis de formatação (Unicode Cf) e o separador mongol, no meio do número.
  const INVISIVEIS: Array<[string, string]> = [
    ['a marca da esquerda para a direita', '\u200e'],
    ['o isolamento da esquerda para a direita', '\u2066'],
    ['o separador de vogal mongol', '\u180e'],
    ['uma etiqueta Unicode', '\u{e0041}'],
  ];
  // [caso, HTML, regra]
  const NA_PAGINA: Array<[string, string, string]> = [
    ...NO_TEXTO.map(([regra, valor]): [string, string, string] => [
      `${regra} no texto`,
      `<p>Contato: ${valor}</p>`,
      regra,
    ]),
    ...TELEFONES_COM_TRACO_TIPOGRAFICO.map((fone): [string, string, string] => [
      `${fone}, com um traço tipográfico`,
      `<p>Contato ${fone}</p>`,
      'telefone-br',
    ]),
    ['um espaço que não quebra', TELEFONE_FORMATADO.replace(' ', '&nbsp;'), 'telefone-br'],
    [
      'um espaço de largura zero no meio',
      TELEFONE_FORMATADO.replace('-', '-&#8203;'),
      'telefone-br',
    ],
    [
      'dígitos de largura inteira',
      // Montado por partes: o escape decodificado seria o telefone no próprio arquivo.
      `${'20 98765'.replace(/[0-9]/g, (d) => String.fromCodePoint(0xff10 + Number(d)))}-4321`,
      'telefone-br',
    ],
    [
      'as partes em elementos na mesma linha',
      '<b>20</b> <i>98765</i><span>-4321</span>',
      'telefone-br',
    ],
    ...ELEMENTOS.map((elemento): [string, string, string] => [
      `o CPF num <${elemento}> logo depois de outro`,
      `<${elemento}>Documento</${elemento}><${elemento}>${CPF_FORMATADO}</${elemento}>`,
      'cpf',
    ]),
    [
      'o celular sem DDD num <span> logo depois de outro',
      `<span>Fone</span><span>${CELULAR_SEM_DDD}</span>`,
      'celular-sem-ddd',
    ],
    ...INVISIVEIS.map(([caso, invisivel]): [string, string, string] => [
      `${caso} no meio do número`,
      TELEFONE_FORMATADO.replace('-', `-${invisivel}`).replace(' ', `${invisivel} `),
      'telefone-br',
    ]),
    ['um atributo', `<img alt="${TELEFONE_FORMATADO}" src="/a.png">`, 'telefone-br'],
    ['um comentário', `<!-- ${TELEFONE_FORMATADO} -->`, 'telefone-br'],
    ['um <template>', `<template><p>${TELEFONE_FORMATADO}</p></template>`, 'telefone-br'],
    [
      'os dados estruturados',
      `<script type="application/ld+json">{"telephone":"${TELEFONE_E164}"}</script>`,
      'telefone-e164',
    ],
    [
      'um endereço codificado',
      `<a href="https://a.test/?fone=${encodeURIComponent(TELEFONE_E164)}">oi</a>`,
      'telefone-e164',
    ],
    [
      'um mailto: codificado',
      `<a href="mailto:${EMAIL_FORA_DA_LISTA.replace('@', '%40')}">oi</a>`,
      'email-fora-da-lista',
    ],
    ['tel: sem número completo', '<a href="tel:190">ligar</a>', 'link-de-telefone'],
    ['TEL: em maiúsculas', '<a href=" TEL:190">ligar</a>', 'link-de-telefone'],
    ['sms:', '<a href="sms:190">mensagem</a>', 'link-de-telefone'],
    ['wa.me sem número', '<a href="https://wa.me/message/ABC">oi</a>', 'link-de-telefone'],
    ['wa.me com número', `<a href="${LINK_WHATSAPP}">oi</a>`, 'link-de-telefone'],
    [
      'api.whatsapp.com',
      '<a href="https://api.whatsapp.com/send?text=oi">oi</a>',
      'link-de-telefone',
    ],
    ['whatsapp://', '<a href="whatsapp://send?text=oi">oi</a>', 'link-de-telefone'],
    ['wa.me no texto', '<p>Fale em wa.me/ivy</p>', 'link-de-telefone'],
    ['callto:', '<a href="callto:190">ligar</a>', 'link-de-telefone'],
  ];
  const NO_CONTEUDO: Array<[string, string]> = [
    ['cpf', CPF_FORMATADO],
    ['celular-sem-ddd', CELULAR_SEM_DDD],
    ['fixo-sem-ddd', FIXO_SEM_DDD],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(
      NA_PAGINA.map(([, html], i) => [`dist/caso-${i}/index.html`, pagina(`<p>Olá</p>${html}`)]),
    ),
    ...Object.fromEntries(
      NO_CONTEUDO.map(([, valor], i) => [
        `conteudo/caso-${i}.ts`,
        `export const a = 1;\nexport const b = '${valor}';\n`,
      ]),
    ),
    'dist/midia/a.svg': `<svg xmlns="http://www.w3.org/2000/svg"><text>${TELEFONE_FORMATADO}</text></svg>`,
  }));

  it('sai com o código de achado', () => {
    expect(resultado().codigo, resultado().saida).toBe(1);
  });

  it('não mostra nenhum valor', () => {
    const valores = [...NO_TEXTO.map(([, valor]) => valor), ...TELEFONES_COM_TRACO_TIPOGRAFICO];
    expect(valores.filter((valor) => resultado().saida.includes(valor))).toEqual([]);
  });

  it.each(NA_PAGINA.map(([caso, , regra], i) => [caso, regra, i] as const))(
    'acha %s na página (%s)',
    (_caso, regra, i) => {
      expect(resultado().saida).toContain(`dist/caso-${i}/index.html: ${regra}`);
    },
  );

  it.each(NO_CONTEUDO.map(([regra], i) => [regra, i] as const))(
    'acha %s no conteúdo, com o número da linha',
    (regra, i) => {
      expect(resultado().saida).toContain(`conteudo/caso-${i}.ts:2: ${regra}`);
    },
  );

  it('acha o dado num SVG do dist/', () => {
    expect(resultado().saida).toContain('dist/midia/a.svg: telefone-br');
  });
});

describe('PDF: o que viola', () => {
  const NO_TEXTO: Array<[string, string]> = [
    ['telefone-br', TELEFONE_FORMATADO],
    ['telefone-e164', TELEFONE_E164],
    ['email-fora-da-lista', EMAIL_FORA_DA_LISTA],
    ['cpf', CPF_FORMATADO],
    ['celular-sem-ddd', CELULAR_SEM_DDD],
    ['fixo-sem-ddd', FIXO_SEM_DDD],
    ['link-de-telefone', 'wa.me/ivy'],
  ];
  // [caso, PDF, o que vem depois do arquivo na saída]
  const CASOS: Array<[string, Buffer, string]> = [
    ...NO_TEXTO.map(([regra, valor]): [string, Buffer, string] => [
      `${regra} no texto da segunda página`,
      criarPdf({ paginas: [['Ivy Gabriel'], ['Contato', valor]] }),
      ` (página 2): ${regra}`,
    ]),
    ...TELEFONES_DA_REVISAO.map((fone): [string, Buffer, string] => [
      `${fone}, um formato da revisão do PR #76`,
      pdfComLinhas(`Contato: ${fone}`),
      ' (página 1): telefone-br',
    ]),
    [
      'um telefone quebrado em duas linhas',
      pdfComLinhas('Fone 20 98765', '4321'),
      ' (página 1): telefone-br',
    ],
    ['um link tel:', criarPdf({ link: 'tel:190' }), ' (página 1): link-de-telefone'],
    ['um link do WhatsApp', criarPdf({ link: LINK_WHATSAPP }), ' (página 1): link-de-telefone'],
    [
      'um link mailto:',
      criarPdf({ link: `mailto:${EMAIL_FORA_DA_LISTA}` }),
      ' (página 1): email-fora-da-lista',
    ],
    ['um comentário', criarPdf({ comentario: TELEFONE_FORMATADO }), ' (página 1): telefone-br'],
    [
      'o dado nas informações',
      criarPdf({ informacoes: { Author: EMAIL_FORA_DA_LISTA } }),
      ' (metadados): email-fora-da-lista',
    ],
    [
      'o dado num campo próprio das informações',
      criarPdf({ informacoes: { Fone: TELEFONE_FORMATADO } }),
      ' (metadados): telefone-br',
    ],
    [
      'o dado no XMP',
      criarPdf({ xmp: XMP_COM_LOCALIZACAO.replace('1,2N', TELEFONE_FORMATADO) }),
      ' (metadados): telefone-br',
    ],
    ['a localização no XMP', criarPdf({ xmp: XMP_COM_LOCALIZACAO }), ': localização'],
    [
      'a localização de uma foto dentro do PDF',
      criarPdf({ imagem: criarJpeg({ exif: COM_LOCALIZACAO }) }),
      ': localização',
    ],
    ['um anexo, que a verificação não lê', criarPdf({ anexo: 'oi' }), ': arquivo anexado'],
    ['um anexo numa anotação da página', criarPdf({ anexoNaPagina: 'oi' }), ': arquivo anexado'],
    ['o dado no índice', criarPdf({ indice: TELEFONE_FORMATADO }), ' (metadados): telefone-br'],
  ];
  const arquivo = (i: number) => `public/curriculo/caso-${i}.pdf`;
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(CASOS.map(([, pdf], i) => [arquivo(i), pdf])),
    'docs/rascunho': criarPdf({ paginas: [[TELEFONE_FORMATADO]] }),
    'docs/com-prefixo': Buffer.concat([
      Buffer.from('lixo antes do PDF\n'),
      criarPdf({ paginas: [[TELEFONE_FORMATADO]] }),
    ]),
    'dist/so-no-dist.pdf': criarPdf({ paginas: [[TELEFONE_FORMATADO]] }),
    'dist/midia/so-no-dist.jpg': criarJpeg({ exif: COM_LOCALIZACAO }),
  }));

  it('sai com o código de achado, sem mostrar os valores', () => {
    expect(resultado().codigo, resultado().saida).toBe(1);
    const valores = [...NO_TEXTO.map(([, valor]) => valor), ...TELEFONES_DA_REVISAO];
    expect(valores.filter((valor) => resultado().saida.includes(valor))).toEqual([]);
  });

  it.each(CASOS.map(([caso, , esperado], i) => [caso, esperado, i] as const))(
    'acha %s',
    (_caso, esperado, i) => {
      expect(resultado().saida).toContain(`${arquivo(i)}${esperado}`);
    },
  );

  it('acha o dado num PDF fora de public/curriculo/ e sem a extensão', () => {
    expect(resultado().saida).toContain('docs/rascunho (página 1): telefone-br');
  });

  it('acha o dado num PDF sem a extensão e com bytes antes do %PDF-', () => {
    expect(resultado().saida).toContain('docs/com-prefixo (página 1): telefone-br');
  });

  it('acha o dado num PDF que só existe no dist/', () => {
    expect(resultado().saida).toContain('dist/so-no-dist.pdf (página 1): telefone-br');
  });

  it('acha a localização numa imagem que só existe no dist/', () => {
    expect(resultado().saida).toContain('dist/midia/so-no-dist.jpg: localização');
  });
});

// Issue #126: o pdfjs-dist não entrega estas partes, ou só as entrega até alguns níveis.
describe('PDF: as partes que o leitor não mostra', () => {
  const ID = idsComFormaDeCpf(1)[0] ?? '';
  const LINK_DE_CERTIFICADO = `https://certificados.test/verify/${ID}`;
  const LIMPO = 'https://exemplo.test/projeto';
  const QUATRO_NIVEIS = ['Um', 'Dois', 'Três', 'Quatro'];
  const FLUXO = '/Length 2 >>\nstream\noi\nendstream\nendobj\n';
  // Uma entrada a mais no catálogo, e os objetos que ela cita, antes da tabela.
  const noCatalogo = (entrada: string, objetos = '% nada') =>
    trocarNoPdf(
      trocarNoPdf(criarPdf(), '/Type /Catalog', `/Type /Catalog ${entrada}`),
      'xref\n0',
      `${objetos}\nxref\n0`,
    );
  // Um /PA com a cadeia escrita como está, para os escapes e o hexadecimal do PDF.
  const comCadeia = (cadeia: string) =>
    trocarNoPdf(criarPdf({ linkAnterior: LIMPO }), /\/URI <[0-9a-f]+>/, `/URI ${cadeia}`);
  const hexa = (texto: string) => Buffer.from(texto, 'latin1').toString('hex');
  // Termina em 0, para o último dígito hexadecimal poder faltar.
  const TELEFONE_COM_ZERO = TELEFONE_FORMATADO.replace(/.$/, '0');
  const noNivel5 = (titulo: string, codificacao?: 'utf-8') =>
    criarPdf({
      indiceEmNiveis: [...QUATRO_NIVEIS, titulo],
      ...(codificacao ? { codificacao } : {}),
    });
  const LINK = 'link-de-telefone';
  // [caso, PDF, a regra]
  const ACUSADOS: Array<[string, Buffer, string]> = [
    ['a URI com letras em octal', comCadeia(String.raw`(\164\145l:190)`), LINK],
    ['a URI com octal de dois dígitos', comCadeia(String.raw`(tel\72+190)`), LINK],
    ['a URI com octal acima de 255', comCadeia(String.raw`(\564\545l:190)`), LINK],
    ['a URI com um tab escrito como escape', comCadeia(String.raw`(te\tl:190)`), LINK],
    [
      'a URI em UTF-16BE com a linha continuada, que desalinharia os bytes',
      comCadeia('(\xfe\xff\0t\0e\\\n\0l\0:\x001\x009\x000)'),
      LINK,
    ],
    [
      'a URI em UTF-16BE com a linha continuada em CR LF',
      comCadeia('(\xfe\xff\0t\0e\\\r\n\0l\0:\x001\x009\x000)'),
      LINK,
    ],
    [
      'o hexadecimal sem o último dígito, que vale zero',
      comCadeia(`<${hexa(TELEFONE_COM_ZERO).slice(0, -1)}>`),
      'telefone-br',
    ],
    [
      'o hexadecimal com espaços e quebras de linha',
      comCadeia(`<${hexa('tel:190').replace(/(.{3})/g, '$1 \n')}>`),
      LINK,
    ],
    [
      'o telefone em UTF-8 no 5º nível',
      noNivel5(TELEFONE_FORMATADO.replace('-', '\u2013'), 'utf-8'),
      'telefone-br',
    ],
    [
      'o travessão do PDFDocEncoding (0x84)',
      noNivel5(TELEFONE_FORMATADO.replace('-', '\x84')),
      'telefone-br',
    ],
    [
      'o sinal de menos do PDFDocEncoding (0x8a)',
      noNivel5(TELEFONE_FORMATADO.replace('-', '\x8a')),
      'telefone-br',
    ],
    [
      'o telefone dentro da marca de idioma',
      noNivel5(`a\x1b${TELEFONE_FORMATADO}\x1bb`),
      'telefone-br',
    ],
    [
      'o link de telefone numa ação adicional (/AA)',
      noCatalogo('/AA << /WC << /S /URI /URI (tel:190) >> >>'),
      LINK,
    ],
    [
      'o telefone no 5º nível do índice',
      criarPdf({ indiceEmNiveis: [...QUATRO_NIVEIS, TELEFONE_FORMATADO] }),
      'telefone-br',
    ],
    [
      'o telefone no fim de um índice de 20 mil níveis',
      criarPdf({ indiceEmNiveis: [...Array<string>(20_000).fill('Item'), TELEFONE_FORMATADO] }),
      'telefone-br',
    ],
    [
      'o link de telefone no /Next de uma ação',
      criarPdf({ acoesDoLink: { acoes: [{ uri: LIMPO }, { uri: 'tel:190' }] } }),
      'link-de-telefone',
    ],
    [
      'o link de telefone no fim de uma cadeia /Next de 20 mil ações, que volta ao começo',
      criarPdf({
        acoesDoLink: {
          acoes: [...Array<{ uri: string }>(20_000).fill({ uri: LIMPO }), { uri: 'tel:190' }],
          circular: true,
        },
      }),
      'link-de-telefone',
    ],
    [
      'o e-mail no /PA',
      criarPdf({ linkAnterior: `mailto:${EMAIL_FORA_DA_LISTA}` }),
      'email-fora-da-lista',
    ],
    [
      'o link de telefone na ação de abertura',
      criarPdf({ abertura: { uri: 'tel:190' } }),
      'link-de-telefone',
    ],
    [
      'a URI em UTF-16BE',
      criarPdf({ link: 'tel:190', codificacao: 'utf-16be' }),
      'link-de-telefone',
    ],
    [
      'a URI em UTF-16LE',
      criarPdf({ link: 'tel:190', codificacao: 'utf-16le' }),
      'link-de-telefone',
    ],
    [
      'a URI em UTF-16BE sem a marca (BOM)',
      trocarNoPdf(criarPdf({ link: 'tel:190', codificacao: 'utf-16be' }), '/URI <feff', '/URI <'),
      'link-de-telefone',
    ],
    [
      'a URI em UTF-16BE com os %XX',
      criarPdf({
        link: `mailto:${encodeURIComponent(EMAIL_FORA_DA_LISTA)}`,
        codificacao: 'utf-16be',
      }),
      'email-fora-da-lista',
    ],
    [
      'a URI em UTF-16BE com um tab no meio, que o navegador tira',
      criarPdf({ link: 'te\tl:190', codificacao: 'utf-16be' }),
      'link-de-telefone',
    ],
    [
      'o /Next dentro de um fluxo de objetos',
      criarPdf({ acoesDoLink: { acoes: [{ uri: LIMPO }, { uri: 'tel:190' }] }, comprimido: {} }),
      'link-de-telefone',
    ],
    [
      'o /Next dentro de um fluxo de objetos sem o /Type',
      trocarNoPdf(
        criarPdf({ acoesDoLink: { acoes: [{ uri: LIMPO }, { uri: 'tel:190' }] }, comprimido: {} }),
        '/Type /ObjStm ',
        '',
      ),
      'link-de-telefone',
    ],
    [
      'o traço tipográfico no 5º nível do índice (0x85, o – do PDFDocEncoding)',
      criarPdf({
        indiceEmNiveis: [...QUATRO_NIVEIS, TELEFONE_FORMATADO.replace('-', '\x85')],
      }),
      'telefone-br',
    ],
    [
      'o telefone com a marca de idioma (ESC) no meio, no 5º nível do índice',
      criarPdf({
        indiceEmNiveis: [...QUATRO_NIVEIS, TELEFONE_FORMATADO.replace('-', '-\x1bpt\x1b')],
      }),
      'telefone-br',
    ],
    [
      'o telefone depois de um escape numa cadeia entre parênteses',
      trocarNoPdf(
        criarPdf({ linkAnterior: LIMPO }),
        /\/URI <[0-9a-f]+>/,
        `/URI (a\\)\\\\ (b) ${TELEFONE_FORMATADO.replace('9', '\\071')})`,
      ),
      'telefone-br',
    ],
    [
      'o link de certificado dentro de outro endereço no /Next',
      criarPdf({
        acoesDoLink: {
          acoes: [{ uri: LIMPO }, { uri: `https://outro.test/p'${LINK_DE_CERTIFICADO}` }],
        },
      }),
      'cpf',
    ],
    [
      'o CPF solto no /PA',
      criarPdf({ linkAnterior: `https://exemplo.test/${CPF_FORMATADO}` }),
      'cpf',
    ],
  ];
  const MOTIVO_JS = 'JavaScript, que a verificação não lê';
  // [caso, PDF, o motivo]
  const NAO_LIDOS: Array<[string, Buffer, string]> = [
    ['um script na abertura', criarPdf({ abertura: { javascript: 'app.beep(0)' } }), MOTIVO_JS],
    [
      'um script num fluxo, no /Next de um link',
      criarPdf({
        acoesDoLink: { acoes: [{ uri: LIMPO }, { javascript: 'app.beep(0)', fluxo: true }] },
      }),
      MOTIVO_JS,
    ],
    [
      'um script com os nomes em #XX',
      criarPdf({ abertura: { javascript: 'app.beep(0)', fluxo: true, nomesEscapados: true } }),
      MOTIVO_JS,
    ],
    [
      'um script dentro de um fluxo de objetos',
      criarPdf({ abertura: { javascript: 'app.beep(0)', fluxo: true }, comprimido: {} }),
      MOTIVO_JS,
    ],
    [
      'um arquivo associado ao documento (/AF), fora de /Names',
      noCatalogo(
        '/AF [<< /Type /Filespec /F (a.odt) /EF << /F 90 0 R >> >>]',
        `90 0 obj\n<< ${FLUXO}`,
      ),
      'arquivo anexado',
    ],
    [
      'o documento de origem no fim do arquivo (/AdditionalStreams)',
      trocarNoPdf(
        trocarNoPdf(criarPdf(), 'trailer\n<<', 'trailer\n<< /AdditionalStreams [/a 90 0 R]'),
        'xref\n0',
        `90 0 obj\n<< ${FLUXO}xref\n0`,
      ),
      'arquivo anexado',
    ],
    [
      'um arquivo solto no PDF, que nenhum objeto cita',
      noCatalogo('', `90 0 obj\n<< /Type /EmbeddedFile ${FLUXO}`),
      'arquivo anexado',
    ],
    [
      'um formulário XFA',
      noCatalogo('/AcroForm << /Fields [] /XFA 90 0 R >>', `90 0 obj\n<< ${FLUXO}`),
      'formulário XFA, que a verificação não lê',
    ],
    [
      'dois fluxos de objetos que só passam do limite juntos',
      trocarNoPdf(
        criarPdf({ comprimido: { sobra: 30 * 1024 * 1024 } }),
        /[0-9]+ 0 obj\n<< \/Type \/ObjStm[^]*?endobj\n/,
        (fluxo) => fluxo + fluxo,
      ),
      'fluxo de objetos grande demais',
    ],
    [
      'um fluxo de objetos com parâmetros do filtro',
      trocarNoPdf(
        criarPdf({ comprimido: {} }),
        '/Filter /FlateDecode',
        '/Filter /FlateDecode /DecodeParms << /Predictor 1 >>',
      ),
      'fluxo de objetos com um filtro que a verificação não lê',
    ],
    [
      'um fluxo de objetos com outro filtro',
      criarPdf({ comprimido: { filtro: 'em hexadecimal' } }),
      'fluxo de objetos com um filtro que a verificação não lê',
    ],
    [
      'um fluxo de objetos que cresce demais',
      criarPdf({ comprimido: { sobra: 51 * 1024 * 1024 } }),
      'fluxo de objetos grande demais',
    ],
    [
      'um fluxo de objetos com o filtro repetido, que abriria só até a metade',
      criarPdf({ comprimido: { filtro: 'repetido' } }),
      'fluxo de objetos que não dá para ler',
    ],
    [
      'um fluxo de objetos com o filtro em outro objeto',
      criarPdf({ comprimido: { filtro: 'em outro objeto' } }),
      'fluxo de objetos que não dá para ler',
    ],
    [
      'um script sem o tipo JavaScript (/Rendition)',
      noCatalogo('/OpenAction << /S /Rendition /JS (app.beep\\(0\\)) >>'),
      MOTIVO_JS,
    ],
    [
      'um script numa ação adicional (/AA)',
      noCatalogo('/AA << /WC << /S /JavaScript /JS (app.beep\\(0\\)) >> >>'),
      MOTIVO_JS,
    ],
    [
      'um fluxo que não fecha',
      trocarNoPdf(criarPdf(), 'xref\n0', '90 0 obj\n<< /Length 2 >>\nstream\noi\nxref\n0'),
      'PDF com um fluxo que não fecha',
    ],
    [
      'um hexadecimal que não fecha',
      trocarNoPdf(criarPdf(), 'startxref', '<41 startxref'),
      'PDF com um texto que não fecha',
    ],
    [
      'um dicionário que não fecha',
      trocarNoPdf(criarPdf(), 'trailer', '<< /A 1\ntrailer'),
      'PDF com um dicionário que não fecha',
    ],
    [
      'um dicionário que fecha a mais e abre de novo, com um fluxo de objetos no meio',
      noCatalogo(
        '',
        '>>\n90 0 obj\n<< /Type /ObjStm /N 1 /First 5 /Length 9 >>\nstream\n91 0 (a)\nendstream\nendobj\n<<',
      ),
      'PDF com um dicionário que não fecha',
    ],
    [
      'um dicionário que fecha a mais, no corpo do arquivo',
      trocarNoPdf(criarPdf(), 'trailer', '>>\ntrailer'),
      'PDF com um dicionário que não fecha',
    ],
    [
      'um texto que não fecha, no corpo do arquivo',
      trocarNoPdf(criarPdf(), 'trailer', '(aberto\ntrailer'),
      'PDF com um texto que não fecha',
    ],
  ];
  // [caso, PDF]
  const LIMPOS: Array<[string, Buffer]> = [
    ['um índice de cinco níveis', criarPdf({ indiceEmNiveis: [...QUATRO_NIVEIS, 'Cinco'] })],
    [
      'uma cadeia /Next circular',
      criarPdf({ acoesDoLink: { acoes: [{ uri: LIMPO }, { uri: LIMPO }], circular: true } }),
    ],
    ['um /PA e uma ação de abertura', criarPdf({ linkAnterior: LIMPO, abertura: { uri: LIMPO } })],
    ['uma URI em UTF-16', criarPdf({ link: LIMPO, codificacao: 'utf-16be' })],
    ['os objetos num fluxo de objetos', criarPdf({ link: LIMPO, comprimido: {} })],
    [
      'um endereço com /JavaScript/, /JS e parênteses',
      criarPdf({ link: 'https://exemplo.test/JavaScript/JS/(a)' }),
    ],
    [
      'o link de certificado no /Next',
      criarPdf({ acoesDoLink: { acoes: [{ uri: LIMPO }, { uri: LINK_DE_CERTIFICADO }] } }),
    ],
    [
      'um fluxo de objetos com CR LF depois de "stream"',
      trocarNoPdf(criarPdf({ comprimido: {} }), /\/ObjStm[^]*?stream\n/, (inicio) =>
        inicio.replace(/\n$/, '\r\n'),
      ),
    ],
    [
      'um comentário com parêntese e sinais de dicionário',
      trocarNoPdf(criarPdf(), 'xref\n0', '% ( >> <<\nxref\n0'),
    ],
    [
      'bytes com parêntese e sinal de dicionário antes do %PDF-',
      Buffer.concat([Buffer.from('( <<\n'), criarPdf()]),
    ],
    [
      'o link de certificado no meio do assunto das informações',
      criarPdf({ informacoes: { Subject: `Certificado: ${LINK_DE_CERTIFICADO}` } }),
    ],
    [
      'o link de certificado no meio de um título do índice',
      criarPdf({ indice: `Certificado: ${LINK_DE_CERTIFICADO}` }),
    ],
  ];
  const acusado = (i: number) => `public/curriculo/acusado-${i}.pdf`;
  const naoLido = (i: number) => `public/curriculo/nao-lido-${i}.pdf`;
  const limpo = (i: number) => `public/curriculo/limpo-${i}.pdf`;
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(ACUSADOS.map(([, pdf], i) => [acusado(i), pdf])),
    ...Object.fromEntries(NAO_LIDOS.map(([, pdf], i) => [naoLido(i), pdf])),
    ...Object.fromEntries(LIMPOS.map(([, pdf], i) => [limpo(i), pdf])),
  }));

  it('não mostra nenhum valor', () => {
    expect(resultado().saida).toContain('achado(s)');
    const valores = [TELEFONE_FORMATADO, EMAIL_FORA_DA_LISTA, CPF_FORMATADO, ID, 'tel:190'];
    expect(valores.filter((valor) => resultado().saida.includes(valor))).toEqual([]);
  });

  it.each(ACUSADOS.map(([caso, , regra], i) => [caso, regra, i] as const))(
    'acusa %s',
    (_caso, regra, i) => {
      expect(resultado().saida.split('\n')).toContain(`  ${acusado(i)} (objetos): ${regra}`);
    },
  );

  it.each(NAO_LIDOS.map(([caso, , motivo], i) => [caso, motivo, i] as const))(
    'falha com %s',
    (_caso, motivo, i) => {
      expect(linhaDe(resultado().saida, naoLido(i))).toContain(`${naoLido(i)}: ${motivo}`);
    },
  );

  it.each(LIMPOS.map(([caso], i) => [caso, i] as const))('aceita %s (controle)', (_caso, i) => {
    expect(resultado().codigo, 'o script leu os PDFs').not.toBeNull();
    expect(resultado().saida).not.toContain(limpo(i));
  });

  it('sai com zero quando os PDFs estão limpos, e diz quantos leu (controle)', () => {
    const r = conferir(Object.fromEntries(LIMPOS.map(([, pdf], i) => [limpo(i), pdf])));
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain(`${LIMPOS.length} PDF(s)`);
  });
});

describe('XML do dist/: CDATA e instruções de processamento', () => {
  const svg = (corpo: string) => `<svg xmlns="http://www.w3.org/2000/svg">${corpo}</svg>`;
  const metades = TELEFONE_FORMATADO.split('-');
  // [caso, XML]
  const ACUSADOS: Array<[string, string]> = [
    ['o telefone num CDATA', svg(`<text><![CDATA[${TELEFONE_FORMATADO}]]></text>`)],
    [
      'o telefone com uma metade no texto e outra num CDATA',
      svg(`<text>${metades[0]}-<![CDATA[${metades[1]}]]></text>`),
    ],
    [
      'o telefone num CDATA de um estilo',
      svg(`<style><![CDATA[/* ${TELEFONE_FORMATADO} */]]></style>`),
    ],
    [
      'o telefone numa instrução',
      `<?nota fone="${TELEFONE_FORMATADO}"?>${svg('<title>a</title>')}`,
    ],
    [
      'o telefone numa instrução dentro de um elemento',
      svg(`<g><?nota ${TELEFONE_FORMATADO}?></g>`),
    ],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(ACUSADOS.map(([, xml], i) => [`dist/midia/xml-${i}.svg`, xml])),
    'dist/midia/limpo.svg': `<?xml version="1.0"?><?xml-stylesheet href="/a.css"?>${svg('<text><![CDATA[Ivy <3]]></text>')}`,
  }));

  it.each(ACUSADOS.map(([caso], i) => [caso, i] as const))('acusa %s', (_caso, i) => {
    expect(resultado().saida.split('\n')).toContain(`  dist/midia/xml-${i}.svg: telefone-br`);
  });

  it('aceita um CDATA e uma instrução sem dado (controle)', () => {
    expect(resultado().codigo, resultado().saida).toBe(1);
    expect(resultado().saida).not.toContain('dist/midia/limpo.svg');
  });
});

describe('PDF: o que falha sem dar para conferir', () => {
  const CASOS: Array<[string, Buffer, string]> = [
    ['não é um PDF', Buffer.from('um texto qualquer'), 'não é um PDF'],
    ['está cortado', criarPdf().subarray(0, 120), 'não deu para ler'],
    ['pede senha', criarPdf({ cifra: 'com senha' }), 'cifrado'],
    ['é cifrado e abre sem senha', criarPdf({ cifra: 'sem senha' }), 'cifrado'],
    ['só tem desenho', criarPdf({ paginas: [[]] }), 'página 1 sem texto'],
    ['tem uma página só de desenho', criarPdf({ paginas: [['Ivy Gabriel'], []] }), 'página 2 sem'],
    ['não traz o nome', criarPdf({ paginas: [['Outra pessoa']] }), 'nome da Ivy'],
  ];
  const arquivo = (i: number) => `public/curriculo/caso-${i}.pdf`;
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(CASOS.map(([, pdf], i) => [arquivo(i), pdf])),
    'conteudo/site.ts': [
      "export const pdf = '/curriculo/falta-no-conteudo.pdf';",
      "export const url = 'https://previa.test/curriculo/falta-pelo-endereco.pdf';",
      "export const fora = '/../falta-fora.pdf';",
      '',
    ].join('\n'),
    'dist/pt/index.html': pagina(
      [
        '<p>Olá</p>',
        '<a href="/curriculo/falta-na-pagina.pdf">CV</a>',
        '<a href="../curriculo/falta-relativo.pdf?v=1">CV</a>',
        '<a href="/docs/sem-nome.pdf">Outro</a>',
      ].join(''),
    ),
    'dist/docs/sem-nome.pdf': criarPdf({ paginas: [['Outra pessoa']] }),
  }));

  it('sai com o código de erro', () => {
    expect(resultado().codigo, resultado().saida).toBe(2);
  });

  it.each(CASOS.map(([caso, , motivo], i) => [caso, motivo, i] as const))(
    'um currículo que %s',
    (_caso, motivo, i) => {
      expect(linhaDe(resultado().saida, arquivo(i))).toContain(motivo);
    },
  );

  it.each([
    ['no conteúdo', 'curriculo/falta-no-conteudo.pdf, citado em conteudo/site.ts'],
    [
      'no conteúdo, pelo endereço do site',
      'curriculo/falta-pelo-endereco.pdf, citado em conteudo/site.ts',
    ],
    ['no conteúdo, com /../', 'falta-fora.pdf, citado em conteudo/site.ts'],
    ['numa página', 'curriculo/falta-na-pagina.pdf, citado em dist/pt/index.html'],
    ['numa página, por um link relativo', 'curriculo/falta-relativo.pdf, citado em dist/pt/'],
  ])('um PDF citado %s e que não existe', (_caso, falta) => {
    expect(resultado().saida).toContain(`falta o dist/${falta}`);
  });

  it('um PDF citado fora do currículo e sem o nome da Ivy', () => {
    expect(resultado().saida).toContain(
      'dist/docs/sem-nome.pdf: citado em dist/pt/index.html, sem o nome da Ivy',
    );
  });
});

describe('imagens', () => {
  const FORMATOS = [
    ['jpg', criarJpeg],
    ['png', criarPng],
    ['webp', criarWebp],
    ['avif', criarAvif],
  ] as const;
  // [caso, arquivo, bytes]
  const COM_LOCALIZACAO_NA_IMAGEM: Array<[string, string, Buffer]> = [
    ...FORMATOS.map(([extensao, criar]): [string, string, Buffer] => [
      `no EXIF de um .${extensao}`,
      `public/midia/exif.${extensao}`,
      criar({ exif: COM_LOCALIZACAO }),
    ]),
    ...FORMATOS.slice(0, 3).map(([extensao, criar]): [string, string, Buffer] => [
      `no XMP de um .${extensao}`,
      `public/midia/xmp.${extensao}`,
      criar({ xmp: XMP_COM_LOCALIZACAO }),
    ]),
    [
      'numa segunda foto dentro do mesmo arquivo',
      'public/midia/duas.jpg',
      Buffer.concat([criarJpeg({ exif: SO_A_CAMERA }), criarJpeg({ exif: COM_LOCALIZACAO })]),
    ],
    [
      'numa imagem fora de public/midia/ e sem a extensão',
      'docs/foto',
      criarJpeg({ exif: COM_LOCALIZACAO }),
    ],
    [
      'no XMP de um .png, num iTXt comprimido',
      'public/midia/xmp-itxt.png',
      criarPng({ xmp: XMP_COM_LOCALIZACAO, blocoDoXmp: 'iTXt' }),
    ],
    [
      'no perfil cru do EXIF de um .png, comprimido',
      'public/midia/perfil-ztxt.png',
      criarPng({ exif: COM_LOCALIZACAO, perfilCru: 'zTXt' }),
    ],
    [
      'no perfil cru do EXIF de um .png, sem compressão',
      'public/midia/perfil-text.png',
      criarPng({ exif: COM_LOCALIZACAO, perfilCru: 'tEXt' }),
    ],
    ['no XMP de um .gif', 'public/midia/xmp.gif', criarGif({ xmp: XMP_COM_LOCALIZACAO })],
    ['no EXIF de um .heic', 'public/midia/exif.heic', criarHeic({ exif: COM_LOCALIZACAO })],
    ...XMPS_COM_LUGAR.map(([lugar, xmp], i): [string, string, Buffer] => [
      `com ${lugar} no XMP de um .jpg`,
      `public/midia/lugar-${i}.jpg`,
      criarJpeg({ xmp }),
    ]),
    ...XMPS_COM_LUGAR.map(([lugar, xmp], i): [string, string, Buffer] => [
      `com ${lugar} no XMP comprimido de um .png`,
      `public/midia/lugar-${i}.png`,
      criarPng({ xmp }),
    ]),
    ['com a cidade no IPTC', 'public/midia/iptc-cidade.jpg', criarJpeg({ iptc: [[90, 'Cidade']] })],
    ['com o bairro no IPTC', 'public/midia/iptc-bairro.jpg', criarJpeg({ iptc: [[92, 'Bairro']] })],
  ];
  // [caso, arquivo, bytes, o motivo na saída]
  const QUE_FALHAM: Array<[string, string, Buffer, string]> = [
    ['um texto com a extensão de imagem', 'texto.jpg', Buffer.from('um texto'), 'formato'],
    ['um arquivo vazio', 'vazio.png', Buffer.alloc(0), 'formato'],
    ['um formato que o site não usa', 'imagem.bmp', Buffer.from('BM000000'), 'formato'],
    ['um ícone ICO', 'favicon.ico', Buffer.from([0, 0, 1, 0, 1, 0]), 'formato'],
    [
      'um JPEG cortado',
      'cortado.jpg',
      criarJpeg({ exif: COM_LOCALIZACAO }).subarray(0, 60),
      'JPEG cortado',
    ],
    [
      'um JPEG sem o marcador do fim',
      'sem-fim.jpg',
      criarJpeg({ exif: COM_LOCALIZACAO }).subarray(0, -2),
      'JPEG cortado',
    ],
    [
      'um JPEG com bytes depois do fim',
      'depois.jpg',
      Buffer.concat([criarJpeg(), Buffer.from('mais')]),
      'dados depois do fim do JPEG',
    ],
    [
      'um PNG sem o bloco do fim',
      'sem-fim.png',
      criarPng({ exif: COM_LOCALIZACAO }).subarray(0, -12),
      'PNG cortado',
    ],
    [
      'um PNG cortado',
      'cortado.png',
      criarPng({ exif: COM_LOCALIZACAO }).subarray(0, 70),
      'PNG cortado',
    ],
    [
      'um PNG com bytes depois do IEND',
      'depois.png',
      Buffer.concat([criarPng(), Buffer.from('mais')]),
      'dados depois do fim do PNG',
    ],
    [
      'um PNG com um bloco que descomprime em mais de 16 MB',
      'bomba.png',
      criarPng({ descomprimido: 17 * 1024 * 1024 }),
      'grande demais',
    ],
    [
      'um WebP cortado',
      'cortado.webp',
      criarWebp({ exif: COM_LOCALIZACAO }).subarray(0, 50),
      'WebP cortado',
    ],
    [
      'um WebP com dados depois do fim',
      'depois.webp',
      Buffer.concat([criarWebp(), Buffer.from('mais')]),
      'dados depois do fim',
    ],
    [
      'um AVIF cortado',
      'cortado.avif',
      criarAvif({ exif: COM_LOCALIZACAO }).subarray(0, 230),
      'imagem cortada',
    ],
    [
      'um GIF cortado',
      'cortado.gif',
      criarGif({ xmp: XMP_COM_LOCALIZACAO }).subarray(0, 40),
      'GIF cortado',
    ],
    [
      'um GIF com dados depois do fim',
      'depois.gif',
      Buffer.concat([criarGif(), Buffer.from('mais;')]),
      'dados depois do fim do GIF',
    ],
    [
      'uma imagem com mais de 50 MB',
      'grande.png',
      Buffer.alloc(50 * 1024 * 1024 + 1),
      'grande demais',
    ],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(COM_LOCALIZACAO_NA_IMAGEM.map(([, arquivo, bytes]) => [arquivo, bytes])),
    ...Object.fromEntries(QUE_FALHAM.map(([, nome, bytes]) => [`public/midia/${nome}`, bytes])),
  }));

  it('sai com o código de erro, pelas que não dá para ler', () => {
    expect(resultado().codigo, resultado().saida).toBe(2);
  });

  it.each(COM_LOCALIZACAO_NA_IMAGEM)('acha a localização %s', (_caso, arquivo) => {
    expect(resultado().saida).toContain(`${arquivo}: localização`);
  });

  it.each(QUE_FALHAM)('falha com %s', (_caso, nome, _bytes, motivo) => {
    expect(linhaDe(resultado().saida, `public/midia/${nome}`)).toContain(motivo);
    expect(linhaDe(resultado().saida, `public/midia/${nome}`)).not.toContain('localização');
  });
});

// Um link de telefone com número, montado por partes, e um curto, como num teste.
const TEL_COM_NUMERO = ['tel', TELEFONE_SO_DIGITOS].join(':');
const TEL_CURTO = ['tel', '190'].join(':');

// O esquema e o tipo montados por partes, para este arquivo não ter uma imagem embutida.
const DATA_IMAGE = ['data', 'image/'].join(':');

describe('todo arquivo de texto do repositório e do dist/: o que viola', () => {
  // [caso, arquivo, conteúdo, regra]
  const CASOS: Array<[string, string, string, string]> = [
    ['o CPF num código', 'src/a.ts', `export const a = '${CPF_FORMATADO}';\n`, 'cpf'],
    [
      'o celular sem DDD num Markdown',
      'README.md',
      `Fone: ${CELULAR_SEM_DDD}\n`,
      'celular-sem-ddd',
    ],
    [
      'o fixo sem DDD num script do dist/',
      'dist/assets/a.js',
      `a("${FIXO_SEM_DDD}");\n`,
      'fixo-sem-ddd',
    ],
    ['o CPF num .txt do dist/', 'dist/robots.txt', `# ${CPF_FORMATADO}\n`, 'cpf'],
    ['o CPF no _headers', 'dist/_headers', `/*\n  X-A: ${CPF_FORMATADO}\n`, 'cpf'],
    ['o CPF no .well-known', 'dist/.well-known/security.txt', `Contact: ${CPF_FORMATADO}\n`, 'cpf'],
    [
      'um tel: com número num JS',
      'scripts/a.mjs',
      `export const a = '${TEL_COM_NUMERO}';\n`,
      'link-de-telefone',
    ],
    [
      'um tel: com número num Markdown',
      'docs/a.md',
      `[ligar](${TEL_COM_NUMERO})\n`,
      'link-de-telefone',
    ],
    [
      'um tel: com número num teste',
      'tests/a.test.ts',
      `const a = '${TEL_COM_NUMERO}';\n`,
      'link-de-telefone',
    ],
    [
      'um callto: com número num JS',
      'src/b.ts',
      `export const a = '${['callto', `+55${TELEFONE_SO_DIGITOS}`].join(':')}';\n`,
      'link-de-telefone',
    ],
    [
      'um tel: curto no conteúdo',
      'conteudo/a.ts',
      `export const a = '${TEL_CURTO}';\n`,
      'link-de-telefone',
    ],
    ['o CPF nas fixtures', 'tests/fixtures/a.ts', `export const a = '${CPF_FORMATADO}';\n`, 'cpf'],
    [
      'o telefone com DDD nas fixtures',
      'tests/fixtures/b.ts',
      `export const a = '${TELEFONE_FORMATADO}';\n`,
      'telefone-br',
    ],
    [
      'o e-mail fora da lista nas fixtures',
      'tests/fixtures/c.ts',
      `export const a = '${EMAIL_FORA_DA_LISTA}';\n`,
      'email-fora-da-lista',
    ],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(CASOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
    [`docs/fone-${TELEFONE_SO_DIGITOS}.txt`]: 'oi\n',
  }));

  it('sai com o código de achado, sem mostrar os valores', () => {
    expect(resultado().codigo, resultado().saida).toBe(1);
    const valores = [CPF_FORMATADO, CELULAR_SEM_DDD, FIXO_SEM_DDD, TELEFONE_SO_DIGITOS];
    expect(valores.filter((valor) => resultado().saida.includes(valor))).toEqual([]);
  });

  it.each(CASOS.map(([caso, arquivo, , regra]) => [caso, arquivo, regra] as const))(
    'acha %s',
    (_caso, arquivo, regra) => {
      expect(resultado().saida).toMatch(
        new RegExp(`${arquivo.replace(/[.]/g, '\\.')}:[0-9]+: ${regra}`),
      );
    },
  );

  it('acha o telefone no nome de um arquivo, e mostra o caminho com ele mascarado', () => {
    expect(resultado().saida).toContain('nome de arquivo (docs/***): telefone-br');
  });
});

describe('todo arquivo de texto: o que passa', () => {
  // [caso, arquivo, conteúdo]
  const LIMPOS: Array<[string, string, string]> = [
    ['um tel: curto num código', 'src/a.ts', `export const a = '${TEL_CURTO}';\n`],
    ['um tel: curto num teste', 'tests/a.test.ts', `const a = '<a href="${TEL_CURTO}">';\n`],
    [
      'o mapa de tipos de campo do React',
      'dist/assets/a.js',
      'var a={search:!0,tel:!0,text:!0};\n',
    ],
    [
      'o celular sem DDD nas fixtures',
      'tests/fixtures/a.ts',
      `export const a = '${CELULAR_SEM_DDD}';\n`,
    ],
    ['o fixo sem DDD nas fixtures', 'tests/fixtures/b.ts', `export const a = '${FIXO_SEM_DDD}';\n`],
    ['um SVG em data: sem base64', 'src/a.css', `a{b:url("${DATA_IMAGE}svg+xml,%3Csvg%3E")}\n`],
  ];
  const resultado = rodarAntes(() =>
    Object.fromEntries(LIMPOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
  );

  it('sai com zero e diz quantos arquivos de texto leu', () => {
    expect(resultado().codigo, resultado().saida).toBe(0);
    expect(resultado().saida).toMatch(/[0-9]+ arquivo\(s\) de texto/);
  });

  it.each(LIMPOS)('%s', (_caso, arquivo) => {
    expect(resultado().saida).not.toContain(arquivo);
  });
});

describe('formatos que a verificação não lê', () => {
  // [caso, arquivo, bytes, motivo]
  const CASOS: Array<[string, string, Buffer, string]> = [
    [
      'um texto em UTF-16 com BOM',
      'docs/a.txt',
      Buffer.from(`\ufeff${CPF_FORMATADO}`, 'utf16le'),
      'codificação',
    ],
    [
      'um texto em UTF-16 sem BOM',
      'docs/b.txt',
      Buffer.from(CPF_FORMATADO, 'utf16le'),
      'codificação',
    ],
    ['um .docx', 'public/a.docx', Buffer.from('PK\x03\x04aaaa'), 'formato'],
    ['um .zip sem a extensão', 'public/pacote', Buffer.from('PK\x03\x04aaaa'), 'formato'],
    [
      'um vídeo MP4',
      'public/v.mp4',
      Buffer.from('\0\0\0\x18ftypisom\0\0\0\0isomiso2', 'latin1'),
      'formato',
    ],
    [
      'um vídeo WebM no dist/',
      'dist/v.webm',
      Buffer.from('\x1aE\xdf\xa3aaaa', 'latin1'),
      'formato',
    ],
  ];
  const resultado = rodarAntes(() =>
    Object.fromEntries(CASOS.map(([, arquivo, bytes]) => [arquivo, bytes])),
  );

  it('sai com o código de erro', () => {
    expect(resultado().codigo, resultado().saida).toBe(2);
  });

  it.each(CASOS)('falha com %s', (_caso, arquivo, _bytes, motivo) => {
    expect(linhaDe(resultado().saida, arquivo)).toContain(motivo);
  });
});

describe('o que passa', () => {
  it('um repositório sem PDF nem imagem, e diz o que leu', () => {
    const r = conferir({});
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 página(s), 0 PDF(s), 0 imagem(ns)');
  });

  it('um currículo, uma foto e páginas sem dado pessoal', () => {
    const r = conferir({
      [CURRICULO]: criarPdf({ link: 'https://exemplo.test/projeto' }),
      'dist/curriculo/ivy-pt.pdf': criarPdf({ link: 'https://exemplo.test/projeto' }),
      'public/midia/foto.jpg': criarJpeg(),
      'conteudo/site.ts': "export const pdf = '/curriculo/ivy-pt.pdf';\n",
      'dist/pt/index.html': pagina(
        `<p>Ivy</p><a href="/curriculo/ivy-pt.pdf">CV</a><a href="mailto:${EMAIL_RESERVADO}">E-mail</a>`,
      ),
    });
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 página(s), 2 PDF(s), 1 imagem(ns)');
  });

  it('um PDF importado pelo Vite, citado pelo caminho do dist/', () => {
    const r = conferir({
      'dist/assets/cv-a1b2c3.pdf': criarPdf(),
      'dist/index.html': pagina('<p>Ivy</p><a href="/assets/cv-a1b2c3.pdf">CV</a>'),
      'dist/pt/index.html': pagina('<p>Ivy</p><a href="../assets/cv-a1b2c3.pdf">CV</a>'),
      'dist/en/index.html': pagina(
        '<p>Ivy</p><a href="https://previa.test/assets/cv-a1b2c3.pdf">CV</a>',
      ),
    });
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 PDF(s)');
  });

  // [caso, arquivo, bytes]
  const LIMPOS: Array<[string, string, Buffer]> = [
    ...[
      ...PERIODOS,
      ...OUTRAS_DATAS,
      ...CAMINHOS_COM_NUMERO,
      ONZE_DIGITOS_QUE_NAO_SAO_CPF,
      DECIMAL_COM_CELULAR,
    ].map((texto, i): [string, string, Buffer] => [
      `${texto} no texto do PDF`,
      `public/curriculo/texto-${i}.pdf`,
      pdfComLinhas(texto.replace('\u2013', '\x96')),
    ]),
    [
      'um período logo depois de um número, em outra linha',
      'public/curriculo/periodos.pdf',
      pdfComLinhas('Java 21', '2023 - 2024', 'React 19', '2021 \x96 2022'),
    ],
    [
      'as datas do PDF, nas informações e no XMP',
      'public/curriculo/datas.pdf',
      criarPdf({
        informacoes: { CreationDate: "D:20261015103045-03'00'", ModDate: 'D:20261015103045Z' },
        xmp: '<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#"><rdf:Description xmlns:xmp="http://ns.adobe.com/xap/1.0/"><xmp:CreateDate>2026-10-15T10:30:45-03:00</xmp:CreateDate></rdf:Description></rdf:RDF></x:xmpmeta>',
      }),
    ],
    [
      'o nome escrito com espaços entre as letras',
      'public/curriculo/espacado.pdf',
      criarPdf({ paginas: [['I V Y  G A B R I E L', 'Dev']] }),
    ],
    [
      'um link de certificado no PDF',
      'public/curriculo/certificado.pdf',
      criarPdf({ link: `https://certificados.test/verify/${TELEFONE_SO_DIGITOS}` }),
    ],
    ...(
      [
        ['jpg', criarJpeg],
        ['png', criarPng],
        ['webp', criarWebp],
        ['avif', criarAvif],
      ] as const
    ).map(([extensao, criar]): [string, string, Buffer] => [
      `um .${extensao} só com o nome da câmera`,
      `public/midia/camera.${extensao}`,
      criar({ exif: SO_A_CAMERA }),
    ]),
    [
      'um .heic só com o nome da câmera',
      'public/midia/camera.heic',
      criarHeic({ exif: SO_A_CAMERA }),
    ],
    [
      'um .png com o perfil cru do EXIF só com o nome da câmera',
      'public/midia/perfil.png',
      criarPng({ exif: SO_A_CAMERA, perfilCru: 'zTXt' }),
    ],
    ['um .gif sem metadados', 'public/midia/limpa.gif', criarGif()],
    ['um .jpg com legenda no IPTC', 'public/midia/legenda.jpg', criarJpeg({ iptc: [[120, 'Oi']] })],
  ];
  const IMAGENS_LIMPAS = 8;
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(LIMPOS.map(([, arquivo, bytes]) => [arquivo, bytes])),
    'conteudo/site.ts': "export const pdf = 'https://certificados.test/a/b.pdf';\n",
  }));

  it('um lote de PDFs, imagens e conteúdo sem dado pessoal, e um PDF de outro site citado', () => {
    expect(resultado().codigo, resultado().saida).toBe(0);
    expect(resultado().saida).toContain(
      `${LIMPOS.length - IMAGENS_LIMPAS} PDF(s), ${IMAGENS_LIMPAS} imagem(ns)`,
    );
  });

  it.each(LIMPOS)('%s', (_caso, arquivo) => {
    expect(resultado().saida).not.toContain(arquivo);
  });
});

describe('histórico do PR', () => {
  it('acha um PDF e uma imagem que entraram e saíram', () => {
    const raiz = repositorio({
      [CURRICULO]: pdfComLinhas(TELEFONE_FORMATADO),
      'public/midia/foto.jpg': criarJpeg({ exif: COM_LOCALIZACAO }),
    });
    commitar(raiz, 'entra');
    rmSync(join(raiz, 'public'), { recursive: true });
    commitar(raiz, 'sai');

    expect(rodar(raiz).codigo).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${CURRICULO} (página 1): telefone-br`);
    expect(r.saida).toContain('public/midia/foto.jpg: localização');
    expect(r.saida).not.toContain(TELEFONE_FORMATADO);
  });

  it('acha a versão antiga de um PDF trocado por outro limpo', () => {
    const raiz = repositorio({ [CURRICULO]: pdfComLinhas(TELEFONE_FORMATADO) });
    commitar(raiz, 'com telefone');
    escrever(raiz, { [CURRICULO]: criarPdf() });
    commitar(raiz, 'sem telefone');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br');
  });

  it('acha um dado no conteúdo de um commit, mesmo já corrigido', () => {
    const raiz = repositorio({ 'conteudo/site.ts': `export const cpf = '${CPF_FORMATADO}';\n` });
    commitar(raiz, 'com cpf');
    escrever(raiz, { 'conteudo/site.ts': 'export const cpf = null;\n' });
    commitar(raiz, 'sem cpf');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('conteudo/site.ts:1: cpf');
  });

  it('acha um dado num arquivo de texto qualquer, mesmo já apagado', () => {
    const raiz = repositorio({ 'src/a.ts': `export const a = '${CPF_FORMATADO}';\n` });
    commitar(raiz, 'com cpf');
    rmSync(join(raiz, 'src/a.ts'));
    commitar(raiz, 'sem cpf');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1: cpf');
  });

  it('confere o mesmo conteúdo em cada caminho em que ele aparece', () => {
    const texto = `export const a = '${TEL_CURTO}';\n`;
    const raiz = repositorio({ 'a/a.ts': texto, 'conteudo/a.ts': texto });
    commitar(raiz, 'o mesmo arquivo em dois lugares');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('conteudo/a.ts:1: link-de-telefone');
  });

  it('acha o telefone no nome de um arquivo que entrou e saiu, sem mostrar o nome', () => {
    const raiz = repositorio({ [`docs/fone-${TELEFONE_SO_DIGITOS}.txt`]: 'oi\n' });
    commitar(raiz, 'entra');
    rmSync(join(raiz, 'docs'), { recursive: true });
    commitar(raiz, 'sai');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12}: nome de arquivo \(docs\/\*\*\*\): telefone-br/);
    expect(r.saida).not.toContain(TELEFONE_SO_DIGITOS);
  });

  it('acha um dado na mensagem de um commit, e diz qual commit', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, `muda\n\nCPF ${CPF_FORMATADO}`);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(mensagem, linha 3\): cpf/);
    expect(r.saida).not.toContain(CPF_FORMATADO);
  });

  it.each([
    ['do autor', 'GIT_AUTHOR_EMAIL', 'e-mail do autor'],
    ['do committer', 'GIT_COMMITTER_EMAIL', 'e-mail do committer'],
  ])('acha o e-mail pessoal %s de um commit', (_caso, variavel, local) => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    git(raiz, 'add', '-A');
    const r0 = spawnSync('git', ['commit', '-qm', 'muda'], {
      cwd: raiz,
      env: { ...process.env, [variavel]: EMAIL_FORA_DA_LISTA },
    });
    expect(r0.status).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(new RegExp(`commit [0-9a-f]{12} \\(${local}\\): email-fora-da-lista`));
    expect(r.saida).not.toContain(EMAIL_FORA_DA_LISTA);
  });

  it('aceita o noreply do GitHub e o da Anthropic, na mensagem, no autor e no committer', () => {
    // Montados por partes, para este arquivo não ser um achado.
    const coautor = ['noreply', 'anthropic.com'].join('@');
    const outro = ['456+outra', 'users.noreply.github.com'].join('@');
    const autor = ['1+alguem', 'users.noreply.github.com'].join('@');
    const committer = ['noreply', 'anthropic.com'].join('@');
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    git(raiz, 'add', '-A');
    const mensagem = `muda\n\nCo-Authored-By: A <${coautor}>\nCo-Authored-By: B <${outro}>`;
    const r0 = spawnSync('git', ['commit', '-qm', mensagem], {
      cwd: raiz,
      env: {
        ...process.env,
        GIT_AUTHOR_EMAIL: autor,
        GIT_COMMITTER_EMAIL: committer,
      },
    });
    expect(r0.status).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(0);
  });

  it('falha com um arquivo antigo de mais de 50 MB, sem o ler', () => {
    const raiz = repositorio({ 'public/midia/grande.png': Buffer.alloc(50 * 1024 * 1024 + 1) });
    commitar(raiz, 'grande');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(2);
    expect(linhaDe(r.saida, 'public/midia/grande.png')).toContain('grande demais');
  });

  it('falha com um PDF antigo que não dá para ler', () => {
    const raiz = repositorio({ [CURRICULO]: criarPdf({ cifra: 'sem senha' }) });
    commitar(raiz, 'cifrado');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('cifrado');
  });

  it('aceita um histórico limpo, e diz quantos arquivos leu', () => {
    const raiz = repositorio({ [CURRICULO]: criarPdf(), 'public/midia/foto.jpg': criarJpeg() });
    commitar(raiz, 'limpos');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 commit(s)');
    expect(r.saida).toContain('1 PDF(s), 1 imagem(ns)');
  });

  it.each([
    ['o intervalo está vazio', 'HEAD', 'está vazio'],
    ['a base não existe', 'nao-existe', 'não existe'],
  ])('falha quando %s', (_caso, base, motivo) => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, 'muda');
    const r = rodar(raiz, 'historico', '--base', base);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain(motivo);
  });
});

describe('erros que falham', () => {
  it('sem o dist/', () => {
    const raiz = repositorio();
    rmSync(join(raiz, 'dist'), { recursive: true });
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('falta o dist/');
  });

  it('com um dist/ sem nenhuma página', () => {
    const raiz = repositorio();
    rmSync(join(raiz, 'dist/index.html'));
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('nenhuma página');
  });

  it('com uma página sem texto', () => {
    const r = conferir({ 'dist/pt/index.html': '<!doctype html><html><body></body></html>' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('dist/pt/index.html: página sem texto');
  });

  it('com um modo desconhecido', () => {
    const r = rodar(repositorio(), 'outro');
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('modo desconhecido');
  });

  it('com --base sem o modo historico', () => {
    const r = rodar(repositorio(), '--base', 'base');
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('--base só vale com historico');
  });

  it('fora de um repositório Git', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'dados-pessoais-sem-git-'));
    pastas.push(raiz);
    escrever(raiz, { 'dist/index.html': pagina('<p>Olá</p>') });
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
  });
});

describe('dependências da verificação', () => {
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8')) as {
    packages: Record<string, { version?: string; dev?: boolean }>;
  };

  it('são só de desenvolvimento, nas versões aprovadas', () => {
    expect(lock.packages['node_modules/pdfjs-dist']).toMatchObject({
      version: '6.5.438',
      dev: true,
    });
    expect(lock.packages['node_modules/exifreader']).toMatchObject({
      version: '4.58.0',
      dev: true,
    });
  });

  it('não trazem o @napi-rs/canvas, que só serve para desenhar', () => {
    expect(Object.keys(lock.packages).filter((nome) => nome.includes('@napi-rs/canvas'))).toEqual(
      [],
    );
  });
});

// Segundo ciclo da revisão adversária do PR #88.
describe('formas codificadas, letras espaçadas e números sem DDD: o que viola', () => {
  const EMAIL_COM = (arroba: string) => EMAIL_FORA_DA_LISTA.replace('@', arroba);
  // [caso, arquivo, conteúdo, o que a saída traz]
  const CASOS: Array<[string, string, string | Buffer, string]> = [
    [
      'um tel: com o + em %2B',
      'src/a.ts',
      `export const a = '${['tel', `%2B55${TELEFONE_SO_DIGITOS}`].join(':')}';\n`,
      'src/a.ts:1: link-de-telefone',
    ],
    ['um e-mail com %40', 'src/b.ts', `const a = '${EMAIL_COM('%40')}';\n`, 'src/b.ts:1: email'],
    ['um e-mail com &#64;', 'docs/a.md', `${EMAIL_COM('&#64;')}\n`, 'docs/a.md:1: email'],
    ['um e-mail com &#x40;', 'docs/b.md', `${EMAIL_COM('&#x40;')}\n`, 'docs/b.md:1: email'],
    ['um e-mail com &commat;', 'docs/c.md', `${EMAIL_COM('&commat;')}\n`, 'docs/c.md:1: email'],
    ['um e-mail com \\u0040', 'src/c.js', `a('${EMAIL_COM('\\u0040')}');\n`, 'src/c.js:1: email'],
    ['um e-mail com \\x40', 'src/d.js', `a('${EMAIL_COM('\\x40')}');\n`, 'src/d.js:1: email'],
    [
      'um telefone em %XX num SVG em data:',
      'src/e.css',
      `a{b:url("${DATA_IMAGE}svg+xml,%3Ctext%3E${encodeURIComponent(TELEFONE_FORMATADO)}%3C/text%3E")}\n`,
      'src/e.css:1: telefone-br',
    ],
    [
      'um texto que começa com "true", sem extensão de fonte',
      'src/f.txt',
      `true\n${CPF_FORMATADO}\n`,
      'src/f.txt:2: cpf',
    ],
    [
      'o celular depois de "Cel."',
      'conteudo/a.ts',
      `Cel.${CELULAR_SEM_DDD}\n`,
      'conteudo/a.ts:1: celular-sem-ddd',
    ],
    [
      'o celular depois de uma vírgula',
      'conteudo/b.ts',
      `nome,${CELULAR_SEM_DDD}\n`,
      'conteudo/b.ts:1: celular-sem-ddd',
    ],
    [
      'o celular com ponto depois de "Cel."',
      'conteudo/c.ts',
      `Cel.${CELULAR_SEM_DDD_COM_PONTO}\n`,
      'conteudo/c.ts:1: celular-sem-ddd',
    ],
    [
      'um PDF com espaço entre as letras (Tc)',
      'docs/tc.pdf',
      criarPdf({ paginas: [['Ivy Gabriel', `Telefone ${TELEFONE_FORMATADO}`]], espacamento: 1.5 }),
      'docs/tc.pdf (página 1): telefone-br',
    ],
    [
      'uma foto JPEG dentro do PDF com o lugar no XMP',
      'docs/foto-xmp.pdf',
      criarPdf({ imagem: criarJpeg({ xmp: XMPS_COM_LUGAR[0]?.[1] }) }),
      'docs/foto-xmp.pdf (imagem 1): localização',
    ],
    [
      'uma foto JPEG dentro do PDF com o lugar no IPTC',
      'docs/foto-iptc.pdf',
      criarPdf({ imagem: criarJpeg({ iptc: [[90, 'Cidade']] }) }),
      'docs/foto-iptc.pdf (imagem 1): localização',
    ],
    [
      'o telefone no caminho de uma página do dist/',
      `dist/fone-${TELEFONE_SO_DIGITOS}/index.html`,
      pagina('<p>Olá</p>'),
      'nome de arquivo (dist/***/index.html): telefone-br',
    ],
    [
      'o CPF no nome de um SVG do dist/',
      `dist/img/${CPF_SO_DIGITOS}.svg`,
      '<svg xmlns="http://www.w3.org/2000/svg"><title>a</title></svg>',
      'nome de arquivo (dist/img/***): cpf',
    ],
  ];
  const resultado = rodarAntes(() =>
    Object.fromEntries(CASOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
  );

  it('sai com o código de achado, sem mostrar os valores', () => {
    expect(resultado().codigo, resultado().saida).toBe(1);
    const valores = [EMAIL_FORA_DA_LISTA, TELEFONE_SO_DIGITOS, CPF_SO_DIGITOS, CELULAR_SEM_DDD];
    expect(valores.filter((valor) => resultado().saida.includes(valor))).toEqual([]);
  });

  it.each(CASOS.map(([caso, , , esperado]) => [caso, esperado] as const))(
    'acha %s',
    (_caso, esperado) => {
      expect(resultado().saida).toContain(esperado);
    },
  );
});

describe('imagens embutidas, PDF salvo por cima, links e citações: o que falha', () => {
  const MOTIVO = 'imagem embutida: use um arquivo';
  // [caso, arquivo, conteúdo, motivo]
  const CASOS: Array<[string, string, string | Buffer, string]> = [
    ['um PNG em base64 num CSS', 'src/a.css', `a{b:url(${DATA_IMAGE}png;base64,AAAA)}\n`, MOTIVO],
    [
      'um data: com parâmetros',
      'src/b.css',
      `a{b:url(${DATA_IMAGE}png;name=a.png;base64,AAAA)}\n`,
      MOTIVO,
    ],
    [
      'um data: com espaço depois da vírgula',
      'src/c.css',
      `a{b:url(${DATA_IMAGE}png;base64, AAAA)}\n`,
      MOTIVO,
    ],
    [
      'um data: com quebra de linha depois da vírgula',
      'src/d.js',
      `a('${DATA_IMAGE}png;base64,\\\nAAAA');\n`,
      MOTIVO,
    ],
    ['um base64 com %2F', 'src/e.css', `a{b:url(${DATA_IMAGE}jpeg;base64,AA%2FBB)}\n`, MOTIVO],
    ['um base64url', 'src/f.css', `a{b:url(${DATA_IMAGE}png;base64,AA-_BB)}\n`, MOTIVO],
    ['um SVG em base64', 'src/g.css', `a{b:url(${DATA_IMAGE}svg+xml;base64,AAAA)}\n`, MOTIVO],
    [
      'uma imagem embutida numa página do dist/',
      'dist/en/index.html',
      pagina(`<p>Olá</p><img alt="" src="${DATA_IMAGE}png;base64,AAAA">`),
      MOTIVO,
    ],
    [
      'uma imagem embutida num SVG do dist/',
      'dist/desenho.svg',
      `<svg xmlns="http://www.w3.org/2000/svg"><image href="${DATA_IMAGE}png;base64,AAAA"/></svg>`,
      MOTIVO,
    ],
    [
      'um PDF salvo por cima, com o telefone na revisão antiga',
      'docs/por-cima.pdf',
      salvarPorCima(criarPdf({ paginas: [['Ivy Gabriel', TELEFONE_FORMATADO]] }), [
        'Ivy Gabriel',
        'Full Stack Developer',
      ]),
      'PDF salvo por cima: exporte de novo',
    ],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(CASOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
    'dist/pt/index.html': pagina(
      `<p>Currículo</p><a href="/cv/${EMAIL_FORA_DA_LISTA.replace('@', '%40')}.pdf">CV</a>`,
    ),
  }));

  it('sai com o código de erro', () => {
    expect(resultado().codigo, resultado().saida).toBe(2);
  });

  it.each(CASOS.map(([caso, arquivo, , motivo]) => [caso, arquivo, motivo] as const))(
    'falha com %s',
    (_caso, arquivo, motivo) => {
      expect(linhaDe(resultado().saida, arquivo)).toContain(motivo);
    },
  );

  it('um PDF citado que falta, com o e-mail em %40: acusa o e-mail e mascara o caminho', () => {
    expect(resultado().saida).toContain('falta o dist/cv/***, citado em dist/pt/index.html');
    expect(resultado().saida).toMatch(/nome de arquivo \(dist\/cv\/\*\*\*\): email-fora-da-lista/);
    expect(resultado().saida).not.toContain(EMAIL_FORA_DA_LISTA.split('@')[0]);
  });
});

describe('links simbólicos', () => {
  it('no repositório e no dist/, falham', () => {
    const raiz = repositorio({ 'src/a.ts': 'export const a = 1;\n' });
    symlinkSync('a.ts', join(raiz, 'src/link.ts'));
    symlinkSync('index.html', join(raiz, 'dist/link.html'));
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(linhaDe(r.saida, 'src/link.ts')).toContain('link simbólico');
    expect(linhaDe(r.saida, 'dist/link.html')).toContain('link simbólico');
  });
});

describe('o uso normal: o que passa', () => {
  // [caso, arquivo, conteúdo]
  const LIMPOS: Array<[string, string, string | Buffer]> = [
    ['um período de doze anos', 'conteudo/a.ts', '2012 \u2013 2024\n'],
    ['um período com mês e doze anos', 'conteudo/b.ts', `${['10', '2012-2024'].join('/')}\n`],
    ['um período com mês, travessão e catorze anos', 'conteudo/c.ts', '12/2010 \u2013 2024\n'],
    ['um ano e um número em linhas seguidas', 'conteudo/d.md', 'Desde 2023\n5000 chamados\n'],
    [
      'um número e outro em parágrafos diferentes',
      'conteudo/e.md',
      'Projeto 2345\n\n-6789 linhas\n',
    ],
    ['duas portas', 'conteudo/f.ts', 'Porta 3000 5173\n'],
    ['duas RFCs', 'conteudo/g.ts', 'RFC 2616 7230\n'],
    ['o fixo sem DDD com espaço', 'conteudo/j.ts', `${FIXO_SEM_DDD_COM_ESPACO}\n`],
    ['um decimal', 'conteudo/h.ts', `${DECIMAL_COM_CELULAR}\n`],
    ['um número com ponto depois de um dígito', 'conteudo/i.ts', `3.${CELULAR_SEM_DDD}\n`],
    [
      'blocos vizinhos numa página',
      'dist/pt/index.html',
      pagina('<p>Sala 2345</p><p>-6789 visitas</p><p>Desde 2023</p><p>5000 chamados</p>'),
    ],
    [
      'os números de um desenho SVG',
      'dist/icone.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CELULAR_SEM_DDD} 1" width="${CELULAR_SEM_DDD}" height="${FIXO_SEM_DDD_COM_PONTO}" transform="translate(${FIXO_SEM_DDD_COM_PONTO})"><title>a</title><path d="M0,${FIXO_SEM_DDD_COM_PONTO}"/><polygon points="0,${FIXO_SEM_DDD}"/></svg>`,
    ],
    ['uma fonte com a extensão', 'public/fonte.woff2', Buffer.from('wOF2\0\0\0\x01', 'latin1')],
    ['um PDF com espaço entre as letras, sem dado', 'docs/tc.pdf', criarPdf({ espacamento: 1.5 })],
    ['uma foto JPEG sem lugar dentro do PDF', 'docs/foto.pdf', criarPdf({ imagem: criarJpeg() })],
  ];
  const resultado = rodarAntes(() =>
    Object.fromEntries(LIMPOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
  );

  it('sai com zero', () => {
    expect(resultado().codigo, resultado().saida).toBe(0);
  });

  it.each(LIMPOS)('%s', (_caso, arquivo) => {
    expect(resultado().saida).not.toContain(arquivo);
  });
});

describe('histórico: commit raiz e e-mails', () => {
  it('lê o commit raiz de um ramo órfão juntado por merge', () => {
    const raiz = repositorio();
    git(raiz, 'checkout', '-q', '--orphan', 'outra');
    git(raiz, 'rm', '-rfq', '.');
    escrever(raiz, { 'b.txt': `${CPF_FORMATADO}\n` });
    commitar(raiz, 'raiz');
    escrever(raiz, { 'b.txt': 'oi\n' });
    commitar(raiz, 'corrige');
    git(raiz, 'checkout', '-q', 'trabalho');
    git(raiz, 'merge', '-q', '--allow-unrelated-histories', '-m', 'junta', 'outra');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('b.txt:1: cpf');
  });

  it.each([
    ['um autor sem domínio', 'GIT_AUTHOR_EMAIL', ['x', 'localhost'].join('@'), 'e-mail do autor'],
    [
      'um committer com noreply no nome',
      'GIT_COMMITTER_EMAIL',
      ['fulano.noreply', 'gmail.com'].join('@'),
      'e-mail do committer',
    ],
  ])('acusa %s', (_caso, variavel, email, local) => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    git(raiz, 'add', '-A');
    const r0 = spawnSync('git', ['commit', '-qm', 'muda'], {
      cwd: raiz,
      env: { ...process.env, [variavel]: email },
    });
    expect(r0.status).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(new RegExp(`commit [0-9a-f]{12} \\(${local}\\): email-fora-da-lista`));
    expect(r.saida).not.toContain(email);
  });

  it('acusa um e-mail com noreply no nome, na mensagem', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, `muda\n\nCo-Authored-By: F <${['fulano.noreply', 'gmail.com'].join('@')}>`);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(mensagem, linha 3\): email-fora-da-lista/);
  });
});

describe('histórico: formas codificadas e imagens embutidas', () => {
  const EMAIL_COM_ENTIDADE = EMAIL_FORA_DA_LISTA.replace('@', '&#64;');
  const IMAGEM = `a{b:url(${DATA_IMAGE}png;base64,AAAA)}\n`;

  it.each([
    [
      'um e-mail com &#64; em conteudo/',
      'conteudo/a.ts',
      `${EMAIL_COM_ENTIDADE}\n`,
      1,
      'conteudo/a.ts:1: email',
    ],
    ['uma imagem embutida em src/', 'src/a.css', IMAGEM, 2, 'src/a.css:1: imagem embutida'],
  ])('acusa %s que entrou e saiu', (_caso, arquivo, conteudo, codigo, esperado) => {
    const raiz = repositorio({ [arquivo]: conteudo });
    commitar(raiz, 'entra');
    rmSync(join(raiz, arquivo));
    commitar(raiz, 'sai');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(codigo);
    expect(r.saida).toContain(esperado);
  });

  it('em tests/, lê só como veio: o &#64; e a imagem embutida que entraram e saíram passam', () => {
    const raiz = repositorio({
      'tests/a.test.ts': `${EMAIL_COM_ENTIDADE}\n`,
      'tests/b.css': IMAGEM,
    });
    commitar(raiz, 'entra');
    rmSync(join(raiz, 'tests'), { recursive: true });
    commitar(raiz, 'sai');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('as regras de texto num texto grande', () => {
  it('sem retrocesso: 1,3 MB de "whatsapp.com/" em poucos segundos', () => {
    const inicio = performance.now();
    const r = conferir({ 'src/a.js': `${'whatsapp.com/'.repeat(100_000)}\n` });
    expect(r.codigo, r.saida).toBe(0);
    expect(performance.now() - inicio).toBeLessThan(5_000);
  }, 120_000);
});

describe('histórico: o committer dos merges do GitHub', () => {
  // O GitHub grava este committer em todo merge de PR e no "Update branch". Montado por
  // partes, para este arquivo não ser um achado.
  const DO_GITHUB = ['noreply', 'github.com'].join('@');

  // Um merge com --no-ff de uma branch com um commit, sobre a base, com o committer dado.
  function mergeCom(nome: string, email: string): string {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, 'muda');
    git(raiz, 'switch', '-qc', 'lado');
    escrever(raiz, { 'b.txt': 'oi\n' });
    commitar(raiz, 'do lado');
    git(raiz, 'switch', '-q', 'trabalho');
    const r = spawnSync('git', ['merge', '-q', '--no-ff', '-m', 'Merge pull request', 'lado'], {
      cwd: raiz,
      env: { ...process.env, GIT_COMMITTER_NAME: nome, GIT_COMMITTER_EMAIL: email },
    });
    expect(r.status, r.stderr?.toString()).toBe(0);
    return raiz;
  }

  it('aceita o merge com o committer do GitHub', () => {
    const r = rodar(mergeCom('GitHub', DO_GITHUB), 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(0);
  });

  it('acusa o merge com um committer de fora da lista (controle)', () => {
    const r = rodar(mergeCom('GitHub', EMAIL_FORA_DA_LISTA), 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(e-mail do committer\): email-fora-da-lista/);
  });

  it('acusa o e-mail do GitHub no autor', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    git(raiz, 'add', '-A');
    const r0 = spawnSync('git', ['commit', '-qm', 'muda'], {
      cwd: raiz,
      env: { ...process.env, GIT_AUTHOR_EMAIL: DO_GITHUB },
    });
    expect(r0.status).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(e-mail do autor\): email-fora-da-lista/);
  });

  it('acusa o e-mail do GitHub na mensagem', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, `muda\n\nCo-Authored-By: G <${DO_GITHUB}>`);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(mensagem, linha 3\): email-fora-da-lista/);
  });
});

describe('PDF: o rótulo colado no telefone, em itens separados', () => {
  // O pdfjs-dist entrega cada pedaço desenhado à parte como um item. Sem espaço entre os
  // itens, "(DD) 9NNNN-NNNNTelefone" não tem a borda que a regra pede depois do número.
  const casos = {
    // O número e, logo depois, o rótulo, encostado nele.
    'rotulo-depois.pdf': [
      { texto: TELEFONE_FORMATADO, x: 0 },
      { texto: 'Telefone', x: 80 },
    ],
    // O rótulo fica antes na página, mas é desenhado depois do número.
    'reverso.pdf': [
      { texto: TELEFONE_FORMATADO, x: 60 },
      { texto: 'Telefone', x: 0 },
    ],
    // Controle: o rótulo e, depois de um espaço, o número, na ordem da página.
    'normal.pdf': [
      { texto: 'Telefone', x: 0 },
      { texto: TELEFONE_FORMATADO, x: 60 },
    ],
  };
  const resultado = rodarAntes(() =>
    Object.fromEntries(
      Object.entries(casos).map(([nome, itens]) => [
        `public/${nome}`,
        criarPdf({ paginas: [['Ivy Gabriel', itens]] }),
      ]),
    ),
  );

  it.each(Object.keys(casos))('acusa o telefone em %s', (nome) => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida).toContain(`public/${nome} (página 1): telefone-br`);
    expect(saida).not.toContain(TELEFONE_FORMATADO);
  });
});

describe('data: em base64 que não é imagem', () => {
  // O esquema montado por partes e o conteúdo codificado na hora: este arquivo não traz
  // nenhum dos dois por inteiro.
  const emBase64 = (texto: string) =>
    `${['data', 'text/plain'].join(':')};base64,${Buffer.from(texto).toString('base64')}`;
  const casos = {
    'src/a.ts': `export const a = '${emBase64(`Telefone ${TELEFONE_FORMATADO}`)}';\n`,
    'docs/a.md': `Veja [o contato](${emBase64(`CPF ${CPF_FORMATADO}`)}).\n`,
    'README.md': `# Projeto\n\n<a href="${emBase64(`Telefone ${TELEFONE_FORMATADO}`)}">x</a>\n`,
  };
  const resultado = rodarAntes(() => ({
    ...casos,
    // Controle: o mesmo esquema com um texto limpo.
    'src/limpo.ts': `export const a = '${emBase64('Olá, mundo')}';\n`,
  }));

  it.each([
    ['src/a.ts:1', 'telefone-br'],
    ['docs/a.md:1', 'cpf'],
    ['README.md:3', 'telefone-br'],
  ])('acusa o conteúdo decodificado em %s', (local, regra) => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida).toContain(`${local} (data: em base64): ${regra}`);
    expect(saida).not.toContain(TELEFONE_FORMATADO);
  });

  it('não acusa o data: em base64 com um texto limpo (controle)', () => {
    expect(resultado().saida).not.toContain('src/limpo.ts');
  });
});

describe('o conteúdo real: links de certificado e faixas numéricas', () => {
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(
      CAMINHOS_COM_NUMERO.map((caminho, i) => [`conteudo/certificado-${i}.md`, `${caminho}\n`]),
    ),
    ...Object.fromEntries(
      IDS_DE_CERTIFICADO_FORA_DO_ENDERECO.map((texto, i) => [
        `conteudo/fora-${i}.md`,
        `${texto}\n`,
      ]),
    ),
    ...Object.fromEntries(
      FAIXAS_NUMERICAS.map((texto, i) => [`conteudo/faixa-${i}.md`, `${texto}\n`]),
    ),
    'conteudo/fixo.md': `Fixo ${FIXO_SEM_DDD}\n`,
  }));

  it.each(CAMINHOS_COM_NUMERO.map((caminho, i) => [caminho, i]))(
    'aceita o link de certificado %s',
    (_caminho, i) => {
      expect(resultado().saida).not.toContain(`conteudo/certificado-${i}.md`);
    },
  );

  it.each(IDS_DE_CERTIFICADO_FORA_DO_ENDERECO.map((texto, i) => [texto, i]))(
    'acusa o número do certificado fora do endereço: %s (controle)',
    (_texto, i) => {
      const { codigo, saida } = resultado();
      expect(codigo, saida).toBe(1);
      expect(saida).toContain(`conteudo/fora-${i}.md:1: telefone-br`);
    },
  );

  it.each(FAIXAS_NUMERICAS.map((texto, i) => [texto, i]))('aceita a faixa %s', (_texto, i) => {
    expect(resultado().saida).not.toContain(`conteudo/faixa-${i}.md`);
  });

  it('acusa o fixo sem DDD de verdade (controle)', () => {
    expect(resultado().saida).toContain('conteudo/fixo.md:1: fixo-sem-ddd');
  });
});

// Issue #103: um id de certificado de 11 dígitos pode ter a forma de um CPF. No link de um
// host da lista (https://<host>/<caminho>/verify/ seguido dos 11 dígitos e do fim do
// caminho, escrito assim), passa; com qualquer outra forma ou fora dele, o mesmo número
// continua acusando. Num host fora da lista, a saída diz que o host precisa entrar nela.
describe('ids de certificado com a forma de um CPF', () => {
  const IDS = idsComFormaDeCpf(60);
  const [ID = '', OUTRO_ID = ''] = IDS;
  const LINK = 'https://certificados.test/verify/';
  // [caso, arquivo, texto]: passam.
  const ACEITOS: Array<[string, string, string]> = [
    ['o link de cada id sorteado', 'conteudo/links.md', IDS.map((id) => `${LINK}${id}`).join('\n')],
    [
      'com um caminho antes do verify',
      'conteudo/idioma.md',
      `https://certificados.test/pt/c/verify/${ID}`,
    ],
    ['com parâmetro', 'conteudo/parametro.md', `${LINK}${ID}?ref=1`],
    // A carga horária na linha de baixo: o par lido colado, com um dígito dos dois lados da
    // quebra, mantém a exceção (code-reviewer, PR #140).
    [
      'com a carga horária na linha de baixo',
      'conteudo/carga.md',
      `Certificado ${LINK}${ID}\n40 horas\n`,
    ],
    [
      'com a carga horária na linha de baixo, com CRLF e recuo',
      'conteudo/carga-crlf.md',
      `Certificado ${LINK}${ID}\r\n  12 horas\r\n`,
    ],
    ['com âncora', 'conteudo/ancora.md', `${LINK}${ID}#topo`],
    ['num link do Markdown', 'conteudo/markdown.md', `[Certificado](${LINK}${ID})`],
    ['num texto do código', 'conteudo/certificados.ts', `export const url = '${LINK}${ID}';`],
    ['no fim de uma frase', 'conteudo/frase.md', `Veja em ${LINK}${ID}.`],
    ['dois links na linha', 'conteudo/dois.md', `${LINK}${ID} e ${LINK}${OUTRO_ID}`],
    ['entre aspas duplas', 'conteudo/certificados.json', `{ "url": "${LINK}${ID}" }`],
    ['entre crases', 'conteudo/crases.ts', `export const url = \`${LINK}${ID}\`;`],
    ['entre < e >', 'conteudo/autolink.md', `<${LINK}${ID}>`],
    ['entre colchetes', 'conteudo/colchetes.md', `[${LINK}${ID}]`],
    ['antes de uma etiqueta HTML', 'conteudo/etiqueta.md', `<b>${LINK}${ID}</b>`],
    ['com um %XX em outro lugar da linha', 'conteudo/outro-xx.md', `${LINK}${ID} 100%25`],
    ['antes de uma vírgula', 'conteudo/virgula.md', `Veja ${LINK}${ID}, de 2024`],
    ['antes de um ponto e vírgula', 'conteudo/ponto-e-virgula.md', `Veja ${LINK}${ID}; de 2024`],
    ['antes de dois pontos', 'conteudo/dois-pontos.md', `Veja ${LINK}${ID}: de 2024`],
    ['antes de uma exclamação', 'conteudo/exclamacao.md', `Veja ${LINK}${ID}! De 2024`],
    ['antes de um ponto com texto depois', 'conteudo/ponto-texto.md', `Veja ${LINK}${ID}. De 2024`],
    ['entre parênteses num texto', 'conteudo/parenteses.md', `Veja (${LINK}${ID})`],
    [
      'num link do Markdown com um endereço no texto',
      'conteudo/markdown-endereco.md',
      `[https://outro.test/p](${LINK}${ID})`,
    ],
    [
      'num link do Markdown com o próprio link no texto',
      'conteudo/markdown-o-link.md',
      `[${LINK}${ID}](${LINK}${ID})`,
    ],
    [
      'depois de mais de 2.000 caracteres e de um espaço',
      'conteudo/prefixo-longo.md',
      `${'a'.repeat(2100)} ${LINK}${ID}`,
    ],
  ];
  // [caso, arquivo, texto]: acusam cpf.
  const ACUSADOS: Array<[string, string, string]> = [
    ['o id solto, sem link', 'conteudo/solto.md', ID],
    ['o id com rótulo', 'conteudo/rotulo.md', `CPF: ${ID}`],
    ['o rótulo antes do link', 'conteudo/rotulo-link.md', `CPF: ${LINK}${ID}`],
    ['o rótulo depois do link', 'conteudo/link-rotulo.md', `${LINK}${ID} (cpf)`],
    ['o rótulo dentro de um nome', 'conteudo/rotulo-nome.ts', `const titularCpf = '${LINK}${ID}';`],
    ['o rótulo com pontos', 'conteudo/rotulo-pontos.md', `C.P.F. ${LINK}${ID}`],
    [
      'o rótulo por extenso',
      'conteudo/rotulo-extenso.md',
      `Cadastro de Pessoa Física: ${LINK}${ID}`,
    ],
    [
      'o link num parâmetro de outro',
      'conteudo/dentro-parametro.md',
      `https://outro.test/r?u=${LINK}${ID}`,
    ],
    [
      'o link no caminho de outro',
      'conteudo/dentro-caminho.md',
      `https://outro.test/go/${LINK}${ID}`,
    ],
    ['o link na âncora de outro', 'conteudo/dentro-ancora.md', `https://outro.test/#${LINK}${ID}`],
    ['uma letra antes do link', 'conteudo/letra-antes.md', `x${LINK}${ID}`],
    ['um espaço antes do verify', 'conteudo/espaco-verify.md', `${LINK} /verify/${ID}`],
    [
      'o verify num parâmetro',
      'conteudo/verify-parametro.md',
      `https://certificados.test/busca?volta=/verify/${ID}`,
    ],
    [
      'o verify depois da âncora',
      'conteudo/verify-ancora.md',
      `https://certificados.test/#/verify/${ID}`,
    ],
    [
      'duas barras antes do verify',
      'conteudo/barras-duplas.md',
      `https://certificados.test//verify/${ID}`,
    ],
    ['o rótulo com um invisível', 'conteudo/rotulo-invisivel.md', `C\u200bPF: ${LINK}${ID}`],
    ['o rótulo em largura inteira', 'conteudo/rotulo-largo.md', `\uff23\uff30\uff26: ${LINK}${ID}`],
    [
      'um invisível no https',
      'conteudo/https-invisivel.md',
      `ht\u200btps://certificados.test/verify/${ID}`,
    ],
    ['um invisível antes de outro segmento', 'conteudo/feff.md', `${LINK}${ID}\ufeff/pdf`],
    [
      'um CPF solto antes de um host fora da lista',
      'conteudo/solto-host.md',
      `${OUTRO_ID} https://outro.test/verify/${ID}`,
    ],
    [
      'um CPF solto depois de um host fora da lista',
      'conteudo/host-solto.md',
      `https://outro.test/verify/${ID} ${OUTRO_ID}`,
    ],
    [
      'um link longo demais',
      'conteudo/longo.md',
      `https://certificados.test/${'a'.repeat(2100)}/verify/${ID}`,
    ],
    ['o id formatado no link', 'conteudo/formatado.md', `${LINK}${formatarComoCpf(ID)}`],
    [
      'o id com espaços no link',
      'conteudo/espacos.md',
      `${LINK}${[ID.slice(0, 3), ID.slice(3, 6), ID.slice(6, 9), ID.slice(9)].join(' ')}`,
    ],
    [
      'o id com traços no link',
      'conteudo/tracos.md',
      `${LINK}${[ID.slice(0, 3), ID.slice(3, 6), ID.slice(6, 9), ID.slice(9)].join('-')}`,
    ],
    [
      'o id só com pontos no link',
      'conteudo/pontos.md',
      `${LINK}${[ID.slice(0, 3), ID.slice(3, 6), ID.slice(6, 9), ID.slice(9)].join('.')}`,
    ],
    [
      'o id com barra antes dos verificadores',
      'conteudo/barra-verificadores.md',
      `${LINK}${ID.slice(0, 9)}/${ID.slice(9)}`,
    ],
    ['um CPF solto depois do link', 'conteudo/depois.md', `${LINK}${ID} ${OUTRO_ID}`],
    ['o mesmo id solto depois do link', 'conteudo/mesmo-depois.md', `${LINK}${ID} ${ID}`],
    ['um CPF antes do link', 'conteudo/antes.md', `${OUTRO_ID} ${LINK}${ID}`],
    ['só o caminho, sem https://', 'conteudo/caminho.md', `/verify/${ID}`],
    ['o link com http://', 'conteudo/http.md', `http://certificados.test/verify/${ID}`],
    ['outro segmento depois do id', 'conteudo/segmento.md', `${LINK}${ID}/pdf`],
    ['uma extensão depois do id', 'conteudo/extensao.md', `${LINK}${ID}.pdf`],
    ['a barra no fim', 'conteudo/barra.md', `${LINK}${ID}/`],
    ['outro caminho', 'conteudo/outro.md', `https://certificados.test/c/${ID}`],
    ['o caminho com maiúscula', 'conteudo/maiuscula.md', `https://certificados.test/Verify/${ID}`],
    ['um segmento entre o verify e o id', 'conteudo/entre.md', `${LINK}tel/${ID}`],
    ['no parâmetro', 'conteudo/no-parametro.md', `https://certificados.test/verify?id=${ID}`],
    ['as barras em %XX', 'conteudo/barras-xx.md', `https://certificados.test%2Fverify%2F${ID}`],
    ['a barra num escape', 'conteudo/escape.md', `https://certificados.test/verify\\u002f${ID}`],
    [
      'a barra de largura inteira',
      'conteudo/barra-larga.md',
      `https://certificados.test/verify\uff0f${ID}`,
    ],
    [
      'um invisível no verify',
      'conteudo/invisivel.md',
      `https://certificados.test/veri\u200bfy/${ID}`,
    ],
    [
      'um invisível no id',
      'conteudo/invisivel-id.md',
      `${LINK}${ID.slice(0, 5)}\u200b${ID.slice(5)}`,
    ],
    // O link dentro de outro endereço, cujo host é outro (o navegador tira o tab).
    [
      'o link dentro de outro endereço, depois de (',
      'conteudo/dentro-parenteses.md',
      `https://outro.test/p(${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço, depois de [',
      'conteudo/dentro-colchete.md',
      `https://outro.test/p[${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço, depois de >',
      'conteudo/dentro-maior.md',
      `https://outro.test/p>${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço, depois de um tab',
      'conteudo/dentro-tab.md',
      `https://outro.test/p\t${LINK}${ID}`,
    ],
    [
      'o link dentro de um endereço sem esquema',
      'conteudo/dentro-www.md',
      `www.outro.test/p(${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço, depois de um tab e de (',
      'conteudo/dentro-tab-parenteses.md',
      `https://outro.test/p\t(${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço, depois de ](',
      'conteudo/dentro-markdown.md',
      `https://outro.test/p](${LINK}${ID}`,
    ],
    [
      'o link dentro de outro endereço mais longo que a janela',
      'conteudo/dentro-longo.md',
      `https://outro.test/${'a'.repeat(2100)}(${LINK}${ID}`,
    ],
    [
      'o link dentro de um endereço que começa com //',
      'conteudo/dentro-barras.md',
      `//outro.test/p(${LINK}${ID}`,
    ],
    [
      'o link dentro de um endereço com barras invertidas',
      'conteudo/dentro-invertidas.md',
      `https:\\\\outro.test\\p(${LINK}${ID}`,
    ],
    [
      'o link dentro de um endereço que começa com barras invertidas',
      'conteudo/dentro-so-invertidas.md',
      `\\\\outro.test\\p(${LINK}${ID}`,
    ],
    [
      'o link dentro de um endereço com http: sem as barras',
      'conteudo/dentro-http.md',
      `http:outro.test/p(${LINK}${ID}`,
    ],
    ['um tab antes do link', 'conteudo/tab-antes.md', `Veja\t${LINK}${ID}`],
    // O id inteiro só na variante decodificada; na linha como veio, o link e o id em claro
    // não formam um id de onze dígitos com o fim do caminho.
    [
      'o id inteiro só depois de decodificar o %XX',
      'conteudo/so-decodificado-xx.md',
      `${LINK}${ID}0 ${LINK}${ID.slice(0, 10)}%3${ID.slice(10)}`,
    ],
    [
      'o id inteiro só depois de decodificar a entidade',
      'conteudo/so-decodificado-entidade.md',
      `${LINK}${ID}x ${LINK}${ID.slice(0, 10)}&#${48 + Number(ID.slice(10))};`,
    ],
    [
      'o id inteiro só depois de decodificar, com o link em claro num parâmetro',
      'conteudo/so-decodificado-parametro.md',
      `https://outro.test/?u=${LINK}${ID}0 ${LINK}${ID.slice(0, 10)}%3${ID.slice(10)}`,
    ],
    // O que vem antes do link e não abre um endereço num texto.
    ['um ? antes do link', 'conteudo/antes-interrogacao.md', `https://outro.test/r?${LINK}${ID}`],
    [
      'um & antes do link',
      'conteudo/antes-e-comercial.md',
      `https://outro.test/r?a=1&${LINK}${ID}`,
    ],
    ['um : antes do link', 'conteudo/antes-dois-pontos.md', `Veja:${LINK}${ID}`],
    ['um @ antes do link', 'conteudo/antes-arroba.md', `usuario@${LINK}${ID}`],
    ['um ; antes do link', 'conteudo/antes-ponto-e-virgula.md', `a;${LINK}${ID}`],
    ['uma vírgula antes do link', 'conteudo/antes-virgula.md', `a,${LINK}${ID}`],
    // O que vem depois do id e não é o fim do caminho.
    ['um & depois do id', 'conteudo/depois-e-comercial.md', `${LINK}${ID}&x=1`],
    ['um traço depois do id', 'conteudo/depois-traco.md', `${LINK}${ID}-x`],
    ['um %20 depois do id', 'conteudo/depois-xx.md', `${LINK}${ID}%20x`],
    // Um delimitador entre o host e o /verify/.
    [
      'aspas entre o host e o verify',
      'conteudo/aspas-no-caminho.md',
      `"https://certificados.test/a"/verify/${ID}`,
    ],
    [
      'um ) entre o host e o verify',
      'conteudo/parenteses-no-caminho.md',
      `(https://certificados.test/a)/verify/${ID}`,
    ],
    // O rótulo em outras formas.
    ['o rótulo em %XX', 'conteudo/rotulo-xx.md', `%43PF: ${LINK}${ID}`],
    ['o rótulo em entidade', 'conteudo/rotulo-entidade.md', `&#67;PF: ${LINK}${ID}`],
    ['o rótulo com espaços', 'conteudo/rotulo-espacos.md', `C P F ${LINK}${ID}`],
    [
      'o rótulo por extenso no plural',
      'conteudo/rotulo-plural.md',
      `Cadastro de Pessoas Físicas: ${LINK}${ID}`,
    ],
    [
      'o id em dígitos de largura inteira',
      'conteudo/digitos-largos.md',
      `${LINK}${[...ID].map((digito) => String.fromCharCode(0xff10 + Number(digito))).join('')}`,
    ],
  ];
  // [caso, arquivo, texto]: acusam cpf e dizem que o host precisa entrar na lista.
  const HOSTS_FORA_DA_LISTA: Array<[string, string, string]> = [
    ['outro host', 'conteudo/host-outro.md', `https://outro.test/verify/${ID}`],
    [
      'o host em maiúsculas',
      'conteudo/host-maiusculo.md',
      `https://Certificados.test/verify/${ID}`,
    ],
    ['um subdomínio', 'conteudo/host-sub.md', `https://www.certificados.test/verify/${ID}`],
    [
      'o host da lista no começo de outro',
      'conteudo/host-sufixo.md',
      `https://certificados.test.outro.test/verify/${ID}`,
    ],
    ['uma porta', 'conteudo/host-porta.md', `https://certificados.test:443/verify/${ID}`],
    [
      'usuário e senha',
      'conteudo/host-usuario.md',
      `https://usuario:senha@certificados.test/verify/${ID}`,
    ],
  ];
  const resultado = rodarAntes(() => ({
    ...Object.fromEntries(ACEITOS.map(([, arquivo, texto]) => [arquivo, `${texto}\n`])),
    ...Object.fromEntries(ACUSADOS.map(([, arquivo, texto]) => [arquivo, `${texto}\n`])),
    ...Object.fromEntries(HOSTS_FORA_DA_LISTA.map(([, arquivo, texto]) => [arquivo, `${texto}\n`])),
    'conteudo/ids-soltos.md': `${IDS.join('\n\n')}\n`,
    'conteudo/base64.md': `data:text/plain;base64,${Buffer.from(`${LINK}${ID}`).toString('base64')}\n`,
    'dist/pt/index.html': pagina(`<p>Ivy</p><a href="${LINK}${ID}">Certificado</a>`),
    [CURRICULO]: criarPdf({ link: `${LINK}${ID}` }),
    'dist/en/index.html': pagina(`<p>Ivy</p><p>${LINK}${ID}</p>`),
    'dist/rotulo-antes/index.html': pagina(
      `<p>Ivy</p><p>CPF da titular: <a href="${LINK}${ID}">ver</a></p>`,
    ),
    'dist/rotulo-depois/index.html': pagina(
      `<p>Ivy</p><p><a href="${LINK}${ID}">ver</a> (CPF)</p>`,
    ),
    'dist/rotulo-no-bloco/index.html': pagina(`<p>Ivy</p><div data-url="${LINK}${ID}">CPF</div>`),
    'dist/rotulo-invisivel-no-bloco/index.html': pagina(
      `<p>Ivy</p><p>C&#8203;PF: <a href="${LINK}${ID}">ver</a></p>`,
    ),
    'dist/href-com-espacos/index.html': pagina(`<p>Ivy</p><a href=" ${LINK}${ID} ">ver</a>`),
    'dist/href-aspa/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/p'${LINK}${ID}">ver</a>`,
    ),
    'dist/href-crase/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/p\`${LINK}${ID}">ver</a>`,
    ),
    'dist/href-menor/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/p&lt;${LINK}${ID}">ver</a>`,
    ),
    'dist/href-espaco/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/p ${LINK}${ID}">ver</a>`,
    ),
    'dist/href-barras/index.html': pagina(
      `<p>Ivy</p><a href="//outro.test/p(${LINK}${ID}">ver</a>`,
    ),
    'dist/href-invertidas/index.html': pagina(
      `<p>Ivy</p><a href="https:\\\\outro.test\\p(${LINK}${ID}">ver</a>`,
    ),
    'dist/href-http/index.html': pagina(
      `<p>Ivy</p><a href="http:outro.test/p(${LINK}${ID}">ver</a>`,
    ),
    'dist/quebra-no-svg.svg': `<svg xmlns="http://www.w3.org/2000/svg"><a href="https://outro.test/p\n${LINK}${ID}"><text>Ivy</text></a></svg>`,
    'public/curriculo/link-dentro.pdf': criarPdf({ link: `https://outro.test/p'${LINK}${ID}` }),
    'public/curriculo/link-quebrado.pdf': criarPdf({ link: `smb://outro.test/p\n${LINK}${ID}` }),
    'public/curriculo/indice-dentro.pdf': criarPdf({
      indice: 'Certificados',
      indiceLink: `https://outro.test/p'${LINK}${ID}`,
    }),
    'public/curriculo/indice-certo.pdf': criarPdf({
      indice: 'Certificados',
      indiceLink: `${LINK}${ID}`,
    }),
    'dist/quebra-codificada.svg': `<svg xmlns="http://www.w3.org/2000/svg"><a href="https://outro.test/p&#10;${LINK}${ID}"><text>Ivy</text></a></svg>`,
    'dist/href-nbsp/index.html': pagina(`<p>Ivy</p><a href="&#160;${LINK}${ID}">ver</a>`),
    'dist/quebra-no-href/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/p\n${LINK}${ID}">ver</a>`,
    ),
    'public/curriculo/texto-certificado.pdf': pdfComLinhas(`${LINK}${ID}`),
  }));

  it.each(ACEITOS)('aceita %s', (_caso, arquivo) => {
    expect(resultado().saida).not.toContain(`${arquivo}:`);
  });

  it('aceita o link no href de uma página', () => {
    expect(resultado().saida).not.toContain('dist/pt/index.html');
  });

  it('aceita o link num PDF', () => {
    expect(resultado().saida).not.toContain(CURRICULO);
  });

  it('aceita o link no texto de uma página', () => {
    expect(resultado().saida).not.toContain('dist/en/index.html');
  });

  it.each([
    ['o rótulo antes do link, no mesmo bloco', 'dist/rotulo-antes/index.html'],
    ['o rótulo depois do link, no mesmo bloco', 'dist/rotulo-depois/index.html'],
    ['o rótulo no texto do elemento do atributo', 'dist/rotulo-no-bloco/index.html'],
    ['o rótulo com um invisível no mesmo bloco', 'dist/rotulo-invisivel-no-bloco/index.html'],
    ['o link depois de uma quebra de linha no href', 'dist/quebra-no-href/index.html'],
    // No atributo, o valor inteiro é o endereço: o link precisa ser ele todo.
    ['o link depois de uma aspa no href', 'dist/href-aspa/index.html'],
    ['o link depois de uma crase no href', 'dist/href-crase/index.html'],
    ['o link depois de um < no href', 'dist/href-menor/index.html'],
    ['o link depois de um espaço no href', 'dist/href-espaco/index.html'],
    ['o link num href que começa com //', 'dist/href-barras/index.html'],
    ['o link num href com barras invertidas', 'dist/href-invertidas/index.html'],
    ['o link num href com http: sem as barras', 'dist/href-http/index.html'],
    ['o link depois de uma quebra de linha num SVG', 'dist/quebra-no-svg.svg'],
    ['o link depois de uma quebra de linha codificada num SVG', 'dist/quebra-codificada.svg'],
    ['o link depois de um espaço sem quebra no href', 'dist/href-nbsp/index.html'],
  ])('acusa o link num atributo com %s (controle)', (_caso, arquivo) => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain(`  ${arquivo}: cpf`);
  });

  it('aceita o link com espaços em volta no href', () => {
    expect(resultado().saida).not.toContain('dist/href-com-espacos/index.html');
  });

  it('acusa o link depois de uma quebra de linha num link de PDF (controle)', () => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain('  public/curriculo/link-quebrado.pdf (página 1): cpf');
  });

  it('acusa o link dentro de outro endereço num item do índice de um PDF (controle)', () => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain('  public/curriculo/indice-dentro.pdf (metadados): cpf');
  });

  it('aceita o link num item do índice de um PDF', () => {
    expect(resultado().saida).not.toContain('public/curriculo/indice-certo.pdf');
  });

  it('acusa o link dentro de outro endereço num link de PDF (controle)', () => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain('  public/curriculo/link-dentro.pdf (página 1): cpf');
  });

  it('aceita o link no texto de um PDF', () => {
    expect(resultado().saida).not.toContain('public/curriculo/texto-certificado.pdf');
  });

  it.each(ACUSADOS)('acusa %s (controle)', (_caso, arquivo) => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain(`  ${arquivo}:1: cpf`);
  });

  it.each(HOSTS_FORA_DA_LISTA)(
    'acusa o link com %s e diz que o host precisa entrar na lista',
    (_caso, arquivo) => {
      const { codigo, saida } = resultado();
      expect(codigo, saida).toBe(1);
      expect(saida.split('\n')).toContain(`  ${arquivo}:1: ${CPF_EM_HOST_FORA_DA_LISTA}`);
    },
  );

  it('acusa o link de certificado num data: em base64', () => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida.split('\n')).toContain('  conteudo/base64.md:1 (data: em base64): cpf');
  });

  // Controle do sorteio: cada id, fora do link, é um CPF para a verificação. Sem isso, o teste
  // dos links passaria com ids que não têm a forma de um CPF.
  it.each(IDS.map((_id, i) => i * 2 + 1))(
    'acusa o id sorteado da linha %i fora do link',
    (linha) => {
      expect(resultado().saida).toContain(`conteudo/ids-soltos.md:${linha}: cpf`);
    },
  );

  it('acusa o link de certificado na mensagem de um commit', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    commitar(raiz, `muda\n\n${LINK}${ID}`);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(mensagem, linha 3\): cpf$/m);
  });

  it('acusa o link de certificado no nome do autor de um commit', () => {
    const raiz = repositorio({ 'a.txt': 'oi\n' });
    git(raiz, 'add', '-A');
    const r0 = spawnSync('git', ['commit', '-qm', 'muda'], {
      cwd: raiz,
      env: { ...process.env, GIT_AUTHOR_NAME: `${LINK}${ID}` },
    });
    expect(r0.status, r0.stderr?.toString()).toBe(0);
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/commit [0-9a-f]{12} \(nome do autor\): cpf$/m);
  });

  it('aceita o link de certificado num arquivo do commit (controle)', () => {
    const raiz = repositorio({ 'conteudo/certificado.md': `${LINK}${ID}\n` });
    commitar(raiz, 'certificado');
    const r = rodar(raiz, 'historico', '--base', 'base');
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('um texto com %PDF- no começo, que não é PDF', () => {
  const resultado = rodarAntes(() => ({
    'docs/formato.md': `# O formato\n\nTodo PDF começa com %PDF-1.7.\nCPF ${CPF_FORMATADO}\n`,
    // Controle: o mesmo texto sem dado passa.
    'docs/limpo.md': '# O formato\n\nTodo PDF começa com %PDF-1.7.\n',
  }));

  it('lê como texto e acusa o dado, na linha dele', () => {
    const { codigo, saida } = resultado();
    expect(codigo, saida).toBe(1);
    expect(saida).toContain('docs/formato.md:4: cpf');
  });

  it('aceita o mesmo texto sem dado', () => {
    expect(resultado().saida).not.toContain('docs/limpo.md');
  });
});

describe('um arquivo grande demais na árvore', () => {
  it('falha sem ler o arquivo, pelo tamanho', () => {
    // Um arquivo esparso de 3 GB: não ocupa o disco, e o Node não consegue lê-lo inteiro.
    const raiz = repositorio({ 'src/grande.txt': '' });
    truncateSync(join(raiz, 'src/grande.txt'), 3 * 1024 ** 3);
    const r = rodar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(linhaDe(r.saida, 'src/grande.txt')).toContain('grande demais (mais de 50 MB)');
  });
});

describe('CPF com espaço entre os dígitos, separadores misturados e rótulo (issue #121)', () => {
  // CPFs gerados (os dois verificadores calculados), com semente própria: nenhum é real.
  const [ID = '', OUTRO_ID = ''] = idsComFormaDeCpf(2, 121);
  const espacadoComPontos = (id: string) =>
    [espacarDigitos(id.slice(0, 3)), espacarDigitos(id.slice(3, 6)), espacarDigitos(id.slice(6, 9))]
      .join(' . ')
      .concat(` - ${espacarDigitos(id.slice(9))}`);
  // [caso, arquivo, conteúdo, o que vem depois do arquivo na saída]: acusam.
  const ACUSADOS: Array<[string, string, string | Buffer, string]> = [
    ['um espaço entre cada dígito', 'conteudo/espacado.md', espacarDigitos(ID), ':1: cpf'],
    [
      'um espaço entre cada dígito, com pontos e traço',
      'conteudo/espacado-formatado.md',
      espacadoComPontos(ID),
      ':1: cpf',
    ],
    [
      'ponto, espaço e traço',
      'conteudo/ponto-espaco-traco.md',
      formatarComSeparadores(ID, ['.', ' ', '-']),
      ':1: cpf',
    ],
    [
      'espaço, ponto e traço',
      'conteudo/espaco-ponto-traco.md',
      formatarComSeparadores(ID, [' ', '.', '-']),
      ':1: cpf',
    ],
    [
      'ponto, traço e traço',
      'conteudo/ponto-traco-traco.md',
      formatarComSeparadores(ID, ['.', '-', '-']),
      ':1: cpf',
    ],
    [
      'ponto, ponto e espaço',
      'conteudo/ponto-ponto-espaco.md',
      formatarComSeparadores(ID, ['.', '.', ' ']),
      ':1: cpf',
    ],
    [
      'três espaços antes dos dois últimos dígitos',
      'conteudo/tres-espacos.md',
      formatarComSeparadores(ID, ['.', '.', '   ']),
      ':1: cpf',
    ],
    [
      'travessão, ponto e sinal de menos',
      'conteudo/travessao.md',
      formatarComSeparadores(ID, ['\u2013', '.', '\u2212']),
      ':1: cpf',
    ],
    ['um tab entre cada dígito', 'conteudo/tab.md', ID.split('').join('\t'), ':1: cpf'],
    [
      'um espaço entre cada dígito, num link de certificado de um host da lista',
      'conteudo/certificado-espacado.md',
      `https://certificados.test/verify/${espacarDigitos(ID)}`,
      ':1: cpf',
    ],
    [
      'o rótulo e um espaço entre cada dígito',
      'conteudo/rotulo-espacado.md',
      `CPF: ${espacarDigitos(ID)}`,
      ':1: cpf',
    ],
    ['o rótulo colado nos onze dígitos', 'conteudo/rotulo-digitos.md', `CPF${ID}`, ':1: cpf'],
    [
      'o rótulo em minúsculas colado nos onze dígitos',
      'conteudo/rotulo-minusculo.ts',
      `export const cpf${ID} = 1;`,
      ':1: cpf',
    ],
    [
      'o rótulo colado no CPF formatado',
      'conteudo/rotulo-formatado.md',
      `CPF${formatarComoCpf(ID)}`,
      ':1: cpf',
    ],
    [
      'o rótulo colado no primeiro dígito, com espaço entre os outros',
      'conteudo/rotulo-primeiro.md',
      `CPF${ID.slice(0, 1)} ${espacarDigitos(ID.slice(1))}`,
      ':1: cpf',
    ],
    [
      'um dígito solto antes dos dígitos espaçados',
      'conteudo/digito-antes.md',
      `Fase 7 ${espacarDigitos(OUTRO_ID)}`,
      ':1: cpf',
    ],
    [
      'um espaço entre cada dígito, numa página',
      'dist/espacado/index.html',
      pagina(`<p>Documento ${espacarDigitos(ID)}</p>`),
      ': cpf',
    ],
    [
      'num PDF, o rótulo colado no primeiro dígito, com espaço entre os outros',
      'public/rotulo-primeiro.pdf',
      pdfComLinhas(`CPF${ID.slice(0, 1)} ${espacarDigitos(ID.slice(1))}`),
      ' (página 1): cpf',
    ],
    [
      'num PDF com espaço entre as letras (Tc), o rótulo colado no CPF formatado',
      'public/tc-rotulo.pdf',
      criarPdf({ paginas: [['Ivy Gabriel', `CPF${formatarComoCpf(ID)}`]], espacamento: 1.5 }),
      ' (página 1): cpf',
    ],
    [
      'num PDF com espaço entre as letras (Tc), separadores misturados',
      'public/tc-misturado.pdf',
      criarPdf({
        paginas: [['Ivy Gabriel', `CPF ${formatarComSeparadores(ID, ['.', ' ', '-'])}`]],
        espacamento: 1.5,
      }),
      ' (página 1): cpf',
    ],
  ];
  // [caso, arquivo, conteúdo]: passam.
  const LIMPOS: Array<[string, string, string]> = [
    [
      'um espaço entre cada dígito, com o verificador errado',
      'conteudo/espacado-errado.md',
      espacarDigitos(comVerificadorErrado(ID)),
    ],
    [
      'separadores misturados, com o verificador errado',
      'conteudo/misturado-errado.md',
      formatarComSeparadores(comVerificadorErrado(ID), ['.', ' ', '-']),
    ],
    [
      'o rótulo colado nos onze dígitos, com o verificador errado',
      'conteudo/rotulo-errado.md',
      `CPF${comVerificadorErrado(ID)}`,
    ],
    [
      'ponto, ponto e espaço, com o verificador errado',
      'conteudo/ponto-ponto-espaco-errado.md',
      formatarComSeparadores(comVerificadorErrado(ID), ['.', '.', ' ']),
    ],
    // As bordas: um número mais longo (um horário em milissegundos, um hash) não é um CPF.
    ['um dígito colado antes dos onze', 'conteudo/doze-antes.md', `7${ID}`],
    ['um dígito colado depois dos onze', 'conteudo/doze-depois.md', `${ID}7`],
    ['uma letra colada depois dos onze', 'conteudo/letra-depois.md', `${ID}x`],
    // Só o rótulo do CPF, e não qualquer letra, abre a borda dos onze dígitos juntos.
    ['os onze dígitos colados a outras letras', 'conteudo/outras-letras.md', `id${ID}`],
    [
      'o id num link de certificado de um host da lista',
      'conteudo/certificado.md',
      `https://certificados.test/verify/${ID}`,
    ],
  ];

  const acusados = rodarAntes(() =>
    Object.fromEntries(ACUSADOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
  );
  const limpos = rodarAntes(() =>
    Object.fromEntries(LIMPOS.map(([, arquivo, conteudo]) => [arquivo, `${conteudo}\n`])),
  );

  it('sai com o código de achado, sem mostrar os dígitos', () => {
    const { codigo, saida } = acusados();
    expect(codigo, saida).toBe(1);
    expect(saida).not.toContain(ID);
  });

  it.each(ACUSADOS.map(([caso, arquivo, , depois]) => [caso, `${arquivo}${depois}`] as const))(
    'acusa %s',
    (_caso, esperado) => {
      expect(acusados().saida).toContain(esperado);
    },
  );

  it('os controles saem com zero', () => {
    expect(limpos().codigo, limpos().saida).toBe(0);
  });

  it.each(LIMPOS)('passa %s', (_caso, arquivo) => {
    expect(limpos().saida).not.toContain(arquivo);
  });

  it('sem retrocesso: linhas longas de dígitos, espaços e separadores dentro do prazo', () => {
    // Um trecho longo de separadores é o que separa o custo linear do que cresce: com um
    // separador ambíguo (\s*[.-]?\s*), as linhas de espaços passam do prazo, depois do
    // primeiro bloco e antes dos dois últimos dígitos. O CPF no fim da
    // última linha é o controle positivo: as linhas longas foram lidas até o fim.
    const linhas = [
      `1 2 3${' '.repeat(300_000)}x`,
      `1 2 3 4 5 6 7 8 9${' '.repeat(300_000)}x`,
      `123${' .'.repeat(50_000)}x`,
      `1 2 3${' -'.repeat(50_000)}x`,
      '1 . 2 - 3 4 5 . 6 7 8 9 0 x '.repeat(20_000),
      '0 '.repeat(200_000),
      `${'1 2 3 4 5 6 7 8 9 0 x '.repeat(20_000)}${espacarDigitos(ID)}`,
    ];
    const raiz = repositorio({ 'src/a.txt': `${linhas.join('\n')}\n` });
    // O prazo encerra o processo: uma regex travada falha aqui, em vez de prender a suíte.
    const r = spawnSync(process.execPath, [SCRIPT], {
      cwd: raiz,
      encoding: 'utf8',
      timeout: 20_000,
    });
    expect(r.signal, 'o script passou do prazo').toBeNull();
    expect(r.status, r.stderr).toBe(1);
    const achados = `${r.stdout}${r.stderr}`.split('\n').filter((l) => l.includes('src/a.txt'));
    expect(achados).toHaveLength(1);
    expect(achados[0]).toContain('src/a.txt:7: cpf');
  }, 120_000);
});

// Issue #122: a exceção do telefone em link de certificado usa a definição de link da regra
// do CPF (scripts/link-de-certificado.mjs). Num host fora de HOSTS_DE_CERTIFICADO, o telefone
// acusa, e a regra diz que o host precisa entrar na lista; a exceção do CPF não muda.
describe('telefone em link de certificado (issue #122)', () => {
  const ID = TELEFONE_SO_DIGITOS;
  // Um fixo de dez dígitos, montado por partes.
  const ID_FIXO = ['20', '3456', '7890'].join('');
  const resultado = rodarAntes(() => ({
    'conteudo/telefone-outro-host.md': `Veja https://outro.test/verify/${ID}\n`,
    'conteudo/telefone-subdominio.md': `https://www.certificados.test/verify/${ID}\n`,
    'conteudo/telefone-host-da-lista.md': `Veja https://certificados.test/verify/${ID}\n`,
    'conteudo/telefone-caminho-solto.md': `/verify/${ID}\n`,
    'conteudo/telefone-fora-do-link.md': `Fone ${ID}\n`,
    'conteudo/telefone-no-caminho.md': `Veja https://certificados.test/${ID}/verify/${ID_FIXO} ok\n`,
    'dist/telefone/index.html': pagina(
      `<p>Ivy</p><a href="https://outro.test/verify/${ID}">Certificado</a>`,
    ),
    'dist/telefone-aceito/index.html': pagina(
      `<p>Ivy</p><a href="https://certificados.test/verify/${ID}">Certificado</a>`,
    ),
  }));

  it.each(['conteudo/telefone-outro-host.md', 'conteudo/telefone-subdominio.md'])(
    'acusa o id num link de host fora da lista em %s e diz que o host precisa entrar nela',
    (arquivo) => {
      const { codigo, saida } = resultado();
      expect(codigo, saida).toBe(1);
      expect(saida.split('\n')).toContain(`  ${arquivo}:1: ${TELEFONE_EM_HOST_FORA_DA_LISTA}`);
    },
  );

  it('acusa o id num link de host fora da lista num atributo de uma página', () => {
    expect(resultado().saida).toContain(
      `dist/telefone/index.html: ${TELEFONE_EM_HOST_FORA_DA_LISTA}`,
    );
  });

  it('aceita o id num link de um host da lista (controle)', () => {
    expect(resultado().saida).not.toContain('conteudo/telefone-host-da-lista.md');
  });

  it('aceita o id num link de um host da lista num atributo de uma página (controle)', () => {
    const { saida } = resultado();
    expect(saida).toContain('dist/telefone/index.html');
    expect(saida).not.toContain('dist/telefone-aceito/index.html');
  });

  it('acusa o caminho solto, sem https:// (controle)', () => {
    expect(resultado().saida.split('\n')).toContain(
      '  conteudo/telefone-caminho-solto.md:1: telefone-br-certificado',
    );
  });

  it('acusa um telefone no caminho de um link aceito', () => {
    expect(resultado().saida.split('\n')).toContain(
      '  conteudo/telefone-no-caminho.md:1: telefone-br',
    );
  });

  it('acusa o telefone fora de link (controle)', () => {
    expect(resultado().saida.split('\n')).toContain(
      '  conteudo/telefone-fora-do-link.md:1: telefone-br',
    );
  });
});

// Issues #132 e #120: as formas do CPF que ainda escapavam depois do PR #128. Espaços
// repetidos ou só em alguns blocos; o número quebrado em duas linhas com CRLF, espaço no fim
// ou recuo; as entidades HTML de espaço e de menos num arquivo de texto; outros rótulos
// colados (CPF nº, CPF/MF, C.P.F); e o formatado colado a letras, que acusa sempre.
describe('CPF com espaços repetidos, em duas linhas, em entidades e com outros rótulos (issues #132 e #120)', () => {
  // CPFs gerados (os dois verificadores calculados), com semente própria: nenhum é real.
  const [ID = ''] = idsComFormaDeCpf(1, 132);
  const ERRADO = comVerificadorErrado(ID);
  const blocos = (id: string) => [id.slice(0, 3), id.slice(3, 6), id.slice(6, 9), id.slice(9)];
  const [A = '', B = '', C = '', D = ''] = blocos(ID);
  // Um dígito como referência numérica (&#48; a &#57;) e na largura inteira (U+FF10 a U+FF19).
  const CODIFICADO = (digito = '') => `&#${48 + Number(digito)};`;
  const LARGO = (digito = '') => String.fromCharCode(0xff10 + Number(digito));
  // [caso, arquivo, conteúdo, o que vem depois do arquivo na saída]: acusam.
  const ACUSADOS: Array<[string, string, string | Buffer, string]> = [
    // Espaços repetidos e o espaço só em alguns blocos.
    [
      'dois espaços entre cada dígito',
      'conteudo/dois-espacos.md',
      ID.split('').join('  '),
      ':1: cpf',
    ],
    [
      'dois espaços entre os blocos',
      'conteudo/dois-espacos-blocos.md',
      formatarComSeparadores(ID, ['  ', '  ', '  ']),
      ':1: cpf',
    ],
    [
      'espaços repetidos em volta do ponto e do traço',
      'conteudo/espacos-em-volta.md',
      formatarComSeparadores(ID, ['  .  ', ' .   ', '  -  ']),
      ':1: cpf',
    ],
    [
      'quatro espaços antes dos dois últimos dígitos',
      'conteudo/quatro-espacos.md',
      formatarComSeparadores(ID, ['.', '.', '    ']),
      ':1: cpf',
    ],
    [
      'o espaço entre os dígitos só no primeiro bloco',
      'conteudo/so-no-primeiro.md',
      `${espacarDigitos(A)} ${B} ${C} ${D}`,
      ':1: cpf',
    ],
    [
      'o espaço entre os dígitos só no segundo bloco, com pontos e traço',
      'conteudo/so-no-segundo.md',
      `${A}.${espacarDigitos(B)}.${C}-${D}`,
      ':1: cpf',
    ],
    // Tab e espaço misturados num bloco (revisão adversária do PR #140).
    [
      'um tab e um espaço no mesmo bloco',
      'conteudo/tab-e-espaco.md',
      `${A.slice(0, 1)}\t${A.slice(1, 2)} ${A.slice(2)} ${B} ${C} ${D}`,
      ':1: cpf',
    ],
    [
      'ThickSpace e thinsp no mesmo bloco',
      'conteudo/thickspace-thinsp.md',
      `${A.slice(0, 1)}&ThickSpace;${A.slice(1, 2)}&thinsp;${A.slice(2)}.${B}.${C}-${D}`,
      ':1: cpf',
    ],
    [
      'dois tabs entre os blocos',
      'conteudo/dois-tabs.md',
      formatarComSeparadores(ID, ['\t\t', '\t\t', '\t\t']),
      ':1: cpf',
    ],
    // Quebrado em duas linhas.
    [
      'quebrado em duas linhas com CRLF',
      'conteudo/crlf.md',
      `${A}.${B}.\r\n${C}-${D}\r\n`,
      ':1: cpf',
    ],
    [
      'só de dígitos, quebrado em duas linhas com CRLF',
      'conteudo/crlf-digitos.md',
      `Documento ${A}${B}\r\n${C}${D}\r\n`,
      ':1: cpf',
    ],
    [
      'quebrado em duas linhas com espaço no fim',
      'conteudo/espaco-no-fim.md',
      `${A}.${B}. \n${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado em duas linhas com CRLF antes dos dois últimos dígitos (já acusava na main)',
      'conteudo/crlf-fim.md',
      `Documento ${A}${B}${C}\r\n${D}\r\n`,
      ':1: cpf',
    ],
    // A quebra no meio de um bloco: o par é lido também colado (revisão adversária do PR #140).
    [
      'o formatado quebrado no meio do segundo bloco',
      'conteudo/meio-do-bloco.md',
      `CPF ${A}.${B.slice(0, 1)}\n${B.slice(1)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'o formatado quebrado no meio do primeiro bloco, com CRLF e recuo',
      'conteudo/meio-do-bloco-crlf.md',
      `Documento ${A.slice(0, 2)}\r\n    ${A.slice(2)}.${B}.${C}-${D}\r\n`,
      ':1: cpf',
    ],
    [
      'só de dígitos, quebrado no meio do terceiro bloco, com espaço no fim',
      'conteudo/meio-do-bloco-digitos.md',
      `Documento ${A}${B}${C.slice(0, 1)} \n${C.slice(1)}${D}\n`,
      ':1: cpf',
    ],
    // O CPF espaçado quebrado dentro de um bloco: o par é lido também com um espaço só no
    // lugar do fim e do recuo (test-engineer, PR #140).
    [
      'com um espaço entre cada dígito, quebrado no meio de um bloco com CRLF',
      'conteudo/espacado-crlf.md',
      `${espacarDigitos(ID.slice(0, 5))}\r\n${espacarDigitos(ID.slice(5))}\r\n`,
      ':1: cpf',
    ],
    [
      'com um espaço entre cada dígito, quebrado no meio de um bloco com espaço no fim',
      'conteudo/espacado-espaco-no-fim.md',
      `${espacarDigitos(ID.slice(0, 7))} \n${espacarDigitos(ID.slice(7))}\n`,
      ':1: cpf',
    ],
    [
      'com um espaço entre cada dígito, quebrado no meio de um bloco com recuo',
      'conteudo/espacado-recuo.md',
      `${espacarDigitos(ID.slice(0, 1))}\n    ${espacarDigitos(ID.slice(1))}\n`,
      ':1: cpf',
    ],
    // A quebra no meio de um bloco com uma entidade, um invisível ou um dígito largo na
    // junção, e com dois espaços entre cada dígito (terceiro ciclo da revisão adversária).
    [
      'quebrado no meio de um bloco, com o último dígito da primeira linha codificado',
      'conteudo/meio-codificado-fim.md',
      `CPF ${A}.${B.slice(0, 1)}${CODIFICADO(B[1])}\n${B.slice(2)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado no meio de um bloco, com o primeiro dígito da segunda linha codificado',
      'conteudo/meio-codificado-comeco.md',
      `Documento ${A}.${B.slice(0, 1)}\n${CODIFICADO(B[1])}${B.slice(2)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado no meio de um bloco, com nbsp no fim da primeira linha',
      'conteudo/meio-nbsp.md',
      `Documento ${A}.${B.slice(0, 2)}&nbsp;\n${B.slice(2)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado no meio de um bloco, com Tab no recuo da segunda linha',
      'conteudo/meio-tab.md',
      `Documento ${A}.${B.slice(0, 2)}\n&Tab;${B.slice(2)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado no meio de um bloco, com o hífen invisível no fim da primeira linha',
      'conteudo/meio-shy.md',
      `Documento ${A}.${B.slice(0, 2)}\u00ad\n${B.slice(2)}.${C}-${D}\n`,
      ':1: cpf',
    ],
    [
      'quebrado no meio de um bloco, com um dígito de largura inteira na quebra',
      'conteudo/meio-largo.md',
      `Documento ${A}.${B.slice(0, 2)}\n${LARGO(B[2])}.${C}-${D}\n`,
      ':1: cpf',
    ],
    // O id de um link de certificado quebrado no meio de um bloco: o link como veio é o do
    // par lido com um espaço, e a exceção não vale (security-auditor, PR #140).
    [
      'o id de um link de certificado quebrado no meio de um bloco',
      'conteudo/link-quebrado.md',
      `https://certificados.test/verify/${ID.slice(0, 5)}\n${ID.slice(5)}\n`,
      ':1: cpf',
    ],
    [
      'com dois espaços entre cada dígito, quebrado no meio de um bloco',
      'conteudo/dois-espacos-meio.md',
      `${ID.slice(0, 4).split('').join('  ')}\n${ID.slice(4).split('').join('  ')}\n`,
      ':1: cpf',
    ],
    [
      'com dois espaços entre cada dígito, quebrado no meio de um bloco com recuo de dois',
      'conteudo/dois-espacos-meio-recuo.md',
      `${ID.slice(0, 4).split('').join('  ')}\n  ${ID.slice(4).split('').join('  ')}\n`,
      ':1: cpf',
    ],
    [
      'quebrado em duas linhas com recuo',
      'conteudo/recuo.md',
      `- ${A}.${B}.\n    ${C}-${D}\n`,
      ':1: cpf',
    ],
    // Entidades HTML de espaço e de menos num arquivo de texto.
    ['thinsp e minus', 'conteudo/thinsp.md', `${A}&thinsp;${B}&thinsp;${C}&minus;${D}`, ':1: cpf'],
    ['ensp, emsp e ndash', 'conteudo/ensp.md', `${A}&ensp;${B}&emsp;${C}&ndash;${D}`, ':1: cpf'],
    [
      'hairsp, numsp e mdash',
      'conteudo/hairsp.md',
      `${A}&hairsp;${B}&numsp;${C}&mdash;${D}`,
      ':1: cpf',
    ],
    [
      'ThinSpace, MediumSpace e puncsp',
      'conteudo/thinspace.md',
      `${A}&ThinSpace;${B}&MediumSpace;${C}&puncsp;${D}`,
      ':1: cpf',
    ],
    [
      'dois nbsp entre os blocos',
      'conteudo/dois-nbsp.md',
      `${A}&nbsp;&nbsp;${B}&nbsp;&nbsp;${C}&nbsp;&nbsp;${D}`,
      ':1: cpf',
    ],
    ['pontos e um horbar', 'conteudo/horbar.md', `${A}.${B}.${C}&horbar;${D}`, ':1: cpf'],
    [
      'um ZeroWidthSpace entre cada dígito',
      'conteudo/zero-width.md',
      ID.split('').join('&ZeroWidthSpace;'),
      ':1: cpf',
    ],
    [
      'num .ts, com thinsp e minus',
      'src/thinsp.ts',
      `export const documento = '${A}&thinsp;${B}&thinsp;${C}&minus;${D}';`,
      ':1: cpf',
    ],
    // Uma entidade do CPF no caminho de um link de certificado de um host da lista: a
    // variante da regra cpf lê o link de outro jeito, e a exceção não vale (code-reviewer,
    // PR #140), como já não valia com &nbsp; ou &hyphen;.
    [
      'o id num link de certificado com shy no caminho',
      'conteudo/certificado-shy.md',
      `https://certificados.test/cursos&shy;java/verify/${ID}`,
      ':1: cpf',
    ],
    // Outros rótulos colados.
    ['CPF nº colado', 'conteudo/cpf-no.md', `CPF nº${ID}`, ':1: cpf'],
    ['CPF Nº colado, em maiúsculas', 'conteudo/cpf-no-maiusculo.md', `CPF Nº${ID}`, ':1: cpf'],
    ['CPF/MF colado', 'conteudo/cpf-mf.md', `CPF/MF${ID}`, ':1: cpf'],
    ['C.P.F colado', 'conteudo/c-p-f.md', `C.P.F${ID}`, ':1: cpf'],
    [
      'o rótulo depois dos dígitos espaçados colados a uma letra',
      'conteudo/rotulo-depois.md',
      `x${espacarDigitos(ID)} é o CPF`,
      ':1: cpf',
    ],
    [
      'o rótulo na linha de cima e os dígitos colados a uma letra na de baixo',
      'conteudo/rotulo-em-cima.md',
      `CPF:\nx${ID}\n`,
      ':1: cpf',
    ],
    ['CPF/MF nº colado', 'conteudo/cpf-mf-no.md', `CPF/MF nº${ID}`, ':1: cpf'],
    [
      'o rótulo na linha e letras coladas depois dos onze dígitos',
      'conteudo/rotulo-letras-depois.md',
      `CPF: ${ID}abc`,
      ':1: cpf',
    ],
    ['CPF/MF colado, numa página', 'dist/cpf-mf/index.html', pagina(`<p>CPF/MF${ID}</p>`), ': cpf'],
    [
      'num PDF, CPF/MF colado',
      'public/cpf-mf.pdf',
      pdfComLinhas(`CPF/MF${ID}`),
      ' (página 1): cpf',
    ],
    [
      'num PDF com espaço entre as letras (Tc), C.P.F colado (já acusava na main: os dígitos saem espaçados)',
      'public/tc-c-p-f.pdf',
      criarPdf({ paginas: [['Ivy Gabriel', `C.P.F${ID}`]], espacamento: 1.5 }),
      ' (página 1): cpf',
    ],
    // O formatado colado a letras (issue #120).
    [
      'o formatado com uma letra depois',
      'conteudo/formatado-letra-depois.md',
      `${formatarComoCpf(ID)}x`,
      ':1: cpf',
    ],
    [
      'o formatado com letras antes',
      'conteudo/formatado-letras-antes.md',
      `id${formatarComoCpf(ID)}`,
      ':1: cpf',
    ],
    [
      'o formatado com letras antes e depois, com o verificador errado (o formatado acusa sempre)',
      'conteudo/formatado-errado-colado.md',
      `ref${formatarComoCpf(ERRADO)}abc`,
      ':1: cpf',
    ],
    [
      'separadores misturados com letras antes',
      'conteudo/misturado-letras-antes.md',
      `abc${formatarComSeparadores(ID, ['.', ' ', '-'])}`,
      ':1: cpf',
    ],
    [
      'o formatado colado a letras, numa página',
      'dist/formatado-colado/index.html',
      pagina(`<p>Doc${formatarComoCpf(ID)}x</p>`),
      ': cpf',
    ],
  ];
  // [caso, arquivo, conteúdo]: passam. Cada forma nova, com o verificador errado.
  const LIMPOS: Array<[string, string, string]> = [
    [
      'dois espaços entre cada dígito, com o verificador errado',
      'conteudo/dois-espacos-errado.md',
      ERRADO.split('').join('  '),
    ],
    [
      'o espaço só no primeiro bloco, com o verificador errado',
      'conteudo/so-no-primeiro-errado.md',
      `${espacarDigitos(ERRADO.slice(0, 3))} ${ERRADO.slice(3, 6)} ${ERRADO.slice(6, 9)} ${ERRADO.slice(9)}`,
    ],
    [
      'quebrado em duas linhas com CRLF, com o verificador errado',
      'conteudo/crlf-errado.md',
      `${ERRADO.slice(0, 3)} ${ERRADO.slice(3, 6)}\r\n  ${ERRADO.slice(6, 9)} ${ERRADO.slice(9)}\r`,
    ],
    [
      'thinsp e minus, com o verificador errado',
      'conteudo/thinsp-errado.md',
      `${ERRADO.slice(0, 3)}&thinsp;${ERRADO.slice(3, 6)}&thinsp;${ERRADO.slice(6, 9)}&minus;${ERRADO.slice(9)}`,
    ],
    ['CPF nº colado, com o verificador errado', 'conteudo/cpf-no-errado.md', `CPF nº${ERRADO}`],
    ['CPF/MF colado, com o verificador errado', 'conteudo/cpf-mf-errado.md', `CPF/MF${ERRADO}`],
    [
      'separadores misturados com letras antes, com o verificador errado',
      'conteudo/misturado-letras-errado.md',
      `abc${formatarComSeparadores(ERRADO, ['.', ' ', '-'])}`,
    ],
    // Sem rótulo na linha, os dígitos colados a letras continuam fora (issue #120).
    // Um espaço diferente nos dois pares de um bloco (o traçado de um ícone SVG, os anos de
    // um PDF com espaço entre as letras), com o verificador certo: no terceiro bloco, e um
    // espaço num par e dois no outro.
    [
      'o espaço só num par do terceiro bloco',
      'conteudo/terceiro-bloco-diferente.md',
      `${A} ${B} ${C.slice(0, 1)} ${C.slice(1)} ${D}`,
    ],
    [
      'grupos de quatro, quatro e três dígitos espaçados, com três espaços entre eles',
      'conteudo/grupos-espacados.md',
      [
        espacarDigitos(ID.slice(0, 4)),
        espacarDigitos(ID.slice(4, 8)),
        espacarDigitos(ID.slice(8)),
      ].join('   '),
    ],
    [
      'um espaço num par do bloco e dois no outro',
      'conteudo/um-e-dois-espacos.md',
      `${A.slice(0, 1)} ${A.slice(1, 2)}  ${A.slice(2)} ${B} ${C} ${D}`,
    ],
    // A quebra no meio de um bloco, com o verificador errado.
    [
      'quebrado no meio de um bloco, com o verificador errado',
      'conteudo/meio-do-bloco-errado.md',
      `Documento ${ERRADO.slice(0, 4)}\n${ERRADO.slice(4)}`,
    ],
    [
      'quebrado no meio de um bloco com dois espaços entre cada dígito, com o verificador errado',
      'conteudo/dois-espacos-meio-errado.md',
      `${ERRADO.slice(0, 4).split('').join('  ')}\n${ERRADO.slice(4).split('').join('  ')}\n`,
    ],
    [
      'espaços repetidos em volta do ponto e do traço, com o verificador errado',
      'conteudo/espacos-em-volta-errado.md',
      formatarComSeparadores(ERRADO, ['  .  ', ' .   ', '  -  ']),
    ],
    [
      'o espaço só no segundo bloco, com pontos e traço e o verificador errado',
      'conteudo/so-no-segundo-errado.md',
      `${ERRADO.slice(0, 3)}.${espacarDigitos(ERRADO.slice(3, 6))}.${ERRADO.slice(6, 9)}-${ERRADO.slice(9)}`,
    ],
    // A letra colada de um lado e o espaço do outro, no meio da linha, e dos dois lados.
    ['um id no meio da linha', 'conteudo/id-no-meio.md', `ref id${ID} ok`],
    ['os dígitos colados a letras dos dois lados', 'conteudo/letras-dos-lados.md', `x${ID}y`],
    [
      'os dígitos espaçados colados a uma letra, no meio da linha',
      'conteudo/espacado-letra-meio.md',
      `x${espacarDigitos(ID)} fim`,
    ],
    [
      'os dígitos com tabs colados a uma letra, sem rótulo',
      'conteudo/tab-letra.md',
      `x${ID.split('').join('\t')}`,
    ],
    [
      'os dígitos espaçados colados a uma letra, sem rótulo',
      'conteudo/espacado-letra.md',
      `x${espacarDigitos(ID)}`,
    ],
    // Um parágrafo (linha em branco) separa as linhas: o par não é lido junto.
    [
      'as duas metades separadas por uma linha em branco',
      'conteudo/paragrafo.md',
      `${A}.${B}.\r\n\r\n${C}-${D}\r`,
    ],
    // O traçado de um ícone: decimais separados por espaço. Dentro de um bloco, o espaço
    // precisa ser o mesmo entre os três dígitos; aqui, o segundo bloco tem nada e um espaço
    // (revisão do code-reviewer no PR #140).
    [
      'o traçado de um ícone SVG com decimais e espaços',
      'dist/icone.svg',
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path d="M0.${A} ${B.slice(0, 2)} ${B.slice(2)}.${C}${D} 0z"/></svg>`,
    ],
    [
      'o traçado de um ícone SVG num arquivo de texto',
      'src/icone.ts',
      `export const d = 'M0.${A} ${B.slice(0, 2)} ${B.slice(2)}.${C}${D} 0z';`,
    ],
  ];

  const acusados = rodarAntes(() =>
    Object.fromEntries(ACUSADOS.map(([, arquivo, conteudo]) => [arquivo, conteudo])),
  );
  const limpos = rodarAntes(() =>
    Object.fromEntries(LIMPOS.map(([, arquivo, conteudo]) => [arquivo, `${conteudo}\n`])),
  );

  it('sai com o código de achado, sem mostrar os dígitos', () => {
    const { codigo, saida } = acusados();
    expect(codigo, saida).toBe(1);
    expect(saida).not.toContain(ID);
  });

  it.each(ACUSADOS.map(([caso, arquivo, , depois]) => [caso, `${arquivo}${depois}`] as const))(
    'acusa %s',
    (_caso, esperado) => {
      expect(acusados().saida).toContain(esperado);
    },
  );

  it('os controles saem com zero', () => {
    expect(limpos().codigo, limpos().saida).toBe(0);
  });

  it.each(LIMPOS)('passa %s', (_caso, arquivo) => {
    expect(limpos().saida).not.toContain(arquivo);
  });
});

// Issue #132: cada entidade HTML de espaço, invisível ou de traço entre os blocos é lida como
// o caractere dela, num arquivo de texto. Roda dadosNaLinha, a função da verificação.
describe('CPF com cada entidade de espaço e de traço entre os blocos (issue #132)', () => {
  const [ID = ''] = idsComFormaDeCpf(1, 132);
  const ERRADO = comVerificadorErrado(ID);
  const ENTIDADES = [
    'Tab',
    'NewLine',
    'nbsp',
    'ensp',
    'emsp',
    'emsp13',
    'emsp14',
    'numsp',
    'puncsp',
    'thinsp',
    'ThinSpace',
    'hairsp',
    'VeryThinSpace',
    'MediumSpace',
    'ThickSpace',
    'ZeroWidthSpace',
    'NegativeVeryThinSpace',
    'NegativeThinSpace',
    'NegativeMediumSpace',
    'NegativeThickSpace',
    'NoBreak',
    'zwnj',
    'zwj',
    'shy',
    'minus',
    'ndash',
    'mdash',
    'horbar',
    // Invisíveis que faltavam (revisão do code-reviewer no PR #140).
    'lrm',
    'rlm',
    'it',
    'InvisibleTimes',
    'ic',
    'InvisibleComma',
    'af',
    'ApplyFunction',
    'NonBreakingSpace',
    'hyphen',
    'dash',
  ];
  const comEntidade = (id: string, nome: string) =>
    formatarComSeparadores(id, [`&${nome};`, `&${nome};`, `&${nome};`]);

  it.each(ENTIDADES)('acusa o CPF com &%s; entre os blocos', (nome) => {
    expect(dadosNaLinha('conteudo/a.md', comEntidade(ID, nome))).toEqual(['cpf']);
  });

  it.each(ENTIDADES)('passa com &%s; entre os blocos, com o verificador errado', (nome) => {
    expect(dadosNaLinha('conteudo/a.md', comEntidade(ERRADO, nome))).toEqual([]);
  });
});

// Revisão adversária do PR #140: as entidades de espaço, invisíveis e de traço do CPF não
// mudam a linha decodificada que as outras regras leem. Com elas no mesmo mapa, uma parte
// codificada na linha fazia sumir um achado da main: o invisível colava os vizinhos, e o
// traço e a quebra de linha separavam. Cada caso aqui acusa na main.
describe('as entidades do CPF não escondem o que as outras regras acusam (PR #140)', () => {
  const [ID = ''] = idsComFormaDeCpf(1, 132);
  // O primeiro dígito do CPF codificado (&#NN;): a linha como veio não traz os onze.
  const PRIMEIRO_CODIFICADO = `&#${48 + Number(ID[0])};${ID.slice(1)}`;
  const NOVE = 48 + 9;
  const TRES = 48 + 3;
  // [caso, linha, opções, regra que acusa].
  const CASOS: Array<[string, string, { publicado?: boolean }, string]> = [
    // O fim não é múltiplo de 10: não é uma faixa (ehFaixa).
    [
      'o fixo depois de uma faixa com ndash',
      `${['2000', '3000'].join('&ndash;')}&#45;${FIXO_SEM_DDD.slice(5, 8)}1`,
      {},
      'fixo-sem-ddd',
    ],
    [
      'o fixo depois de letras e de um zwnj',
      `abc&zwnj;&#${TRES};${FIXO_SEM_DDD.slice(1)}`,
      {},
      'fixo-sem-ddd',
    ],
    [
      'o celular depois de letras e de um zwj',
      `abc&zwj;&#${NOVE};${CELULAR_SEM_DDD.slice(1)}`,
      {},
      'celular-sem-ddd',
    ],
    [
      'o e-mail com um shy antes de outro domínio',
      `${EMAIL_FORA_DA_LISTA.replace('@', '&commat;')}&shy;.test`,
      {},
      'email-fora-da-lista',
    ],
    [
      'o telefone E.164 com um zwj antes de mais dígitos',
      `&plus;${TELEFONE_E164.slice(1)}&zwj;234`,
      {},
      'telefone-e164',
    ],
    [
      'o link de telefone com um NewLine antes do phone=',
      `whatsapp.com/send?text=oi&NewLine;&phone=%35%35${TELEFONE_SO_DIGITOS}`,
      { publicado: false },
      'link-de-telefone',
    ],
    ['o CPF com um shy antes de letras', `${PRIMEIRO_CODIFICADO}&shy;abc`, {}, 'cpf'],
    ['o CPF depois de letras e de um zwj', `abc&zwj;${PRIMEIRO_CODIFICADO}`, {}, 'cpf'],
    // Do security-auditor: o CPF com as entidades que a main já trocava, depois de um dígito.
    [
      'o CPF com period e hyphen depois de um dígito e de um zwnj',
      `7&zwnj;${formatarComSeparadores(ID, ['&period;', '&period;', '&hyphen;'])}`,
      {},
      'cpf',
    ],
  ];

  it.each(CASOS)('acusa %s', (_caso, linha, opcoes, regra) => {
    expect(dadosNaLinha('conteudo/a.md', linha, opcoes)).toContain(regra);
  });
});
