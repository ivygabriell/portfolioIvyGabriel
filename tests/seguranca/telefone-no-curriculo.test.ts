// Prova da exceção do telefone no currículo (CONSTRAINTS.md, "Sem telefone nem dado pessoal";
// decisão da pessoa em 2026-12-23, issue #166):
// - um número de telefone, com o DDD, passa só no texto das páginas de public/curriculo/pt.pdf
//   e en.pdf, e na cópia igual deles no dist/; o mesmo número nos dois;
// - em qualquer outro lugar do PDF, em outro arquivo e em outro PDF, continua acusado, e os
//   outros dados continuam acusados no currículo;
// - no histórico valem as mesmas regras, e os segredos aceitam o PDF comprimido;
// - um PDF em public/ fora de curriculo/ falha (issue #159).
// Cada caso tem o seu controle, com números fictícios. Apagar ou enfraquecer este teste é
// mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  caminhoParaMostrar,
  dadosNaLinha,
  dadosNasLinhas,
  dadosNoCurriculo,
  trocarTelefones,
} from '../../scripts/regras-de-dados-pessoais.mjs';
import {
  EMAIL_DO_GIT_DE_TESTE,
  EMAIL_FORA_DA_LISTA,
  LINK_WHATSAPP,
  OUTRO_TELEFONE,
  TELEFONE_DE_OUTRO_PAIS,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TELEFONES_EM_FORMA_RECUSADA,
  TELEFONES_EM_FORMATOS_COMUNS,
  TELEFONES_NA_FORMA_ACEITA,
} from '../fixtures/contato';
import { criarPdf, XMP_COM_LOCALIZACAO } from '../fixtures/documentos';
import {
  CELULAR_SEM_DDD,
  CELULAR_SEM_DDD_COM_PONTO,
  CPF_COM_ESPACOS,
  CPF_COM_HIFENS,
  CPF_FORMATADO,
  CPF_SO_DIGITOS,
  FIXO_SEM_DDD,
  FIXO_SEM_DDD_COM_PONTO,
  formatarComoCpf,
  idsComFormaDeCpf,
} from '../fixtures/pessoais';

const PT = 'public/curriculo/pt.pdf';
const EN = 'public/curriculo/en.pdf';
// A mesma forma, com o +55 e sem os parênteses.
const COM_O_55 = TELEFONES_NA_FORMA_ACEITA[3] as string;
const DIFERENTES = 'telefones diferentes';
// O número aceito que começa pelo DDD, sem os parênteses, e um CPF que termina nos dígitos do DDD:
// juntos, os dois últimos dígitos do CPF podem ser lidos como o DDD.
const SEM_PARENTESES = TELEFONES_NA_FORMA_ACEITA[1] as string;
const DDD = TELEFONE_SO_DIGITOS.slice(0, 2);
const CPF_COM_FIM_NO_DDD = formatarComoCpf(
  idsComFormaDeCpf(5000).find((id) => id.endsWith(DDD)) as string,
);
const CPF_SEM_O_FIM = CPF_COM_FIM_NO_DDD.slice(0, -2);
const pastas: string[] = [];

type Arquivos = Record<string, string | Buffer>;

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

function commitar(raiz: string, arquivos: Arquivos): void {
  escrever(raiz, arquivos);
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', 'muda');
}

function repositorio(arquivos: Arquivos = {}): string {
  const raiz = mkdtempSync(join(tmpdir(), 'telefone-no-curriculo-'));
  pastas.push(raiz);
  symlinkSync(resolve('node_modules'), join(raiz, 'node_modules'));
  git(raiz, 'init', '-q', '-b', 'base');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  commitar(raiz, {
    '.gitignore': 'node_modules\ndist/\n',
    'dist/index.html': '<!doctype html><title>Ivy</title><main>Olá</main>',
  });
  git(raiz, 'switch', '-qc', 'trabalho');
  escrever(raiz, arquivos);
  return raiz;
}

/** Um repositório em que a base já tem o pt.pdf com o número aceito. */
function repositorioComCurriculo(): string {
  const raiz = repositorio();
  commitar(raiz, { [PT]: NA_BASE });
  git(raiz, 'branch', '-f', 'base');
  return raiz;
}

function rodar(raiz: string, script: string, ...args: string[]) {
  const r = spawnSync(process.execPath, [resolve(`scripts/${script}.mjs`), ...args], {
    cwd: raiz,
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

const conferir = (arquivos: Arquivos) => rodar(repositorio(arquivos), 'dados-pessoais');
const historico = (raiz: string, script = 'dados-pessoais') =>
  rodar(raiz, script, 'historico', '--base', 'base');

/** Um currículo com o nome e as linhas dadas, comprimido como os programas exportam. */
function curriculo(...linhas: string[]): Buffer {
  return criarPdf({ paginas: [['Ivy Gabriel', ...linhas]], textoDasPaginas: 'comprimido' });
}

const NA_BASE = curriculo(TELEFONE_FORMATADO);

function semOsNumeros(saida: string): void {
  expect(saida).not.toMatch(/98765|4321|4322/);
}

afterAll(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('a troca do telefone aceito por uma palavra', () => {
  it.each(TELEFONES_NA_FORMA_ACEITA)('troca %s e guarda o número', (telefone) => {
    const telefones = new Set<string>();

    const texto = trocarTelefones(`Telefone: ${telefone} | São Paulo`, telefones);

    expect(texto).toMatch(/^Telefone: +aceito +\| São Paulo$/);
    expect([...telefones]).toEqual([TELEFONE_SO_DIGITOS]);
  });

  it.each(TELEFONES_EM_FORMA_RECUSADA)('não troca %s, e as regras o acusam', (telefone) => {
    const telefones = new Set<string>();

    const texto = trocarTelefones(`Telefone: ${telefone}`, telefones);

    expect(texto).toBe(`Telefone: ${telefone}`);
    expect(telefones.size).toBe(0);
    expect(dadosNaLinha(PT, texto, { publicado: true })).not.toEqual([]);
  });

  it.each(['0', 'a', '_', '\uff12', '\u200b22'])(
    'não troca o número com "%s" colado no fim',
    (colado) => {
      const telefones = new Set<string>();

      trocarTelefones(`${TELEFONE_FORMATADO}${colado}`, telefones);

      expect(telefones.size).toBe(0);
    },
  );

  it.each([TELEFONE_FORMATADO, `+55${TELEFONE_FORMATADO}`])(
    'aceita %s sem o espaço junto dos parênteses',
    (telefone) => {
      const telefones = new Set<string>();

      trocarTelefones(telefone.replace(' ', ''), telefones);

      expect([...telefones]).toEqual([TELEFONE_SO_DIGITOS]);
    },
  );

  // Na dúvida, o número não é trocado, e as regras o acusam: um dígito perto dele pode ser de
  // outro dado.
  it.each([
    ['um ano e um espaço', '2024 '],
    ['um dígito e um ponto', '9.'],
    ['um dígito, um hífen e um espaço', '464- '],
    ['um dígito e um traço entre espaços', '43 \u2013 '],
    ['um dígito e uma barra', '9/'],
    ['um dígito e um caractere invisível', '43\u00ad'],
    ['um dígito de largura inteira', '4\uff13'],
    ['um hífen de largura inteira depois de um dígito', '464\uff0d'],
    ['uma entidade', '43&#8203;'],
    ['o código de outro país e dois-pontos', '+54: '],
    ['o código de outro país entre colchetes', '[+54] '],
    ['o código de outro país e um traço', '+54 \u2013 '],
    ['o código de outro país com o + de largura inteira', '\uff0b54 '],
    ['o 55 sem o +', '55 '],
  ])('não troca o número depois de %s', (_caso, antes) => {
    const telefones = new Set<string>();

    const texto = trocarTelefones(`${antes}${SEM_PARENTESES}`, telefones);

    expect(telefones.size).toBe(0);
    expect(dadosNaLinha(PT, texto, { publicado: true })).not.toEqual([]);
  });

  it.each([
    ['um espaço e um dígito', ' 22'],
    ['um hífen entre espaços e quatro dígitos', ' - 7890'],
    ['um traço e quatro dígitos', '\u20137890'],
    ['um hífen que não quebra e dois dígitos', '\u201122'],
    ['uma barra de largura inteira e um dígito', '\uff0f22'],
    ['um ponto e um dígito', '.22'],
    ['um @', '@provedor.invalid'],
    ['um @ de largura inteira', '\uff20provedor.invalid'],
    ['um @ codificado em %XX', '%40provedor.invalid'],
    ['um @ codificado numa entidade', '&#64;provedor.invalid'],
  ])('não troca o número antes de %s', (_caso, depois) => {
    const telefones = new Set<string>();

    const texto = trocarTelefones(`${TELEFONE_FORMATADO}${depois}`, telefones);

    expect(telefones.size).toBe(0);
    expect(dadosNaLinha(PT, texto, { publicado: true })).not.toEqual([]);
  });

  it('guarda os dois números de uma linha', () => {
    const telefones = new Set<string>();

    trocarTelefones(`${TELEFONE_FORMATADO} | ${OUTRO_TELEFONE}`, telefones);

    expect(telefones.size).toBe(2);
  });

  it('aceita o espaço e o hífen que não quebram a linha, como o editor de texto os grava', () => {
    const telefones = new Set<string>();

    trocarTelefones(TELEFONE_FORMATADO.replace(' ', '\u00a0').replace('-', '\u2011'), telefones);

    expect([...telefones]).toEqual([TELEFONE_SO_DIGITOS]);
  });
});

// O alvo da regra: fora o número aceito, tudo o que as regras acusam sozinho continua acusado ao
// lado dele. As regras são as mesmas de sempre, e a comparação é com elas.
describe('outro dado ao lado do telefone aceito', () => {
  const DADOS = [
    ...TELEFONES_EM_FORMA_RECUSADA,
    ...TELEFONES_EM_FORMATOS_COMUNS,
    CELULAR_SEM_DDD,
    FIXO_SEM_DDD,
    FIXO_SEM_DDD_COM_PONTO,
    CELULAR_SEM_DDD_COM_PONTO,
    TELEFONE_DE_OUTRO_PAIS,
    `tel:${TELEFONE_E164}`,
    LINK_WHATSAPP,
    CPF_FORMATADO,
    CPF_SO_DIGITOS,
    CPF_COM_ESPACOS,
    CPF_COM_HIFENS,
    EMAIL_FORA_DA_LISTA,
  ];
  const ENTRE = [' ', ' | ', ' / ', '/', ', ', ',', '; ', ' - ', '-', '.', '. ', ' ou ', ' e '];
  const MAIS = [' • ', ' (', ' + ', '&', ' fixo: ', '\t', '\n', '\n- ', '\nou '];
  const OPCOES = { publicado: true, certificado: true };
  const acusa = (texto: string) => dadosNasLinhas(PT, texto.split('\n'), OPCOES).length > 0;
  const casos = DADOS.flatMap((dado) =>
    [...ENTRE, ...MAIS].flatMap((entre) =>
      TELEFONES_NA_FORMA_ACEITA.flatMap((telefone) => [
        { dado, texto: `${telefone}${entre}${dado}` },
        { dado, texto: `${dado}${entre}${telefone}` },
      ]),
    ),
  );
  const escapa = ({ texto }: { texto: string }) => {
    const telefones = new Set<string>();
    const achados = dadosNoCurriculo(PT, texto.split('\n'), telefones, OPCOES);
    return achados.length === 0 && telefones.size < 2;
  };

  it('cada dado acusa sozinho (controle)', () => {
    expect(DADOS.filter((dado) => !acusa(dado))).toEqual([]);
    expect(casos.length).toBeGreaterThan(4000);
  });

  it('nenhum escapa, antes ou depois do número, com qualquer separador', () => {
    expect(casos.filter(escapa).map(({ texto }) => texto)).toEqual([]);
  });

  // Um dado que divide dígitos com o número: tirar o número tiraria um pedaço dele.
  it.each([
    ['com um espaço', `${CPF_SEM_O_FIM} ${SEM_PARENTESES}`],
    ['quebrado em duas linhas', `${CPF_SEM_O_FIM}\n${SEM_PARENTESES}`],
    ['com espaços', `${CPF_COM_FIM_NO_DDD.replace(/[.-]/g, ' ').slice(0, -2)}${SEM_PARENTESES}`],
    ['com um traço', `${CPF_SEM_O_FIM.slice(0, -1)}\u2013${SEM_PARENTESES}`],
  ])('acusa o CPF que termina no DDD do número, %s', (_caso, texto) => {
    const achados = dadosNoCurriculo(PT, texto.split('\n'), new Set(), OPCOES);

    expect(achados.map(({ regra }) => regra)).toContain('cpf');
  });

  // Encostado numa letra ou em outro dígito, um número não é trocado, e as regras de sempre não o
  // reconhecem.
  it.each([
    ['um segundo número com uma letra depois', `${OUTRO_TELEFONE}Recado${TELEFONE_FORMATADO}`],
    [
      'um segundo número com uma letra antes',
      `${TELEFONE_FORMATADO} Recado${OUTRO_TELEFONE.slice(1)}`,
    ],
    ['um CPF depois', `${TELEFONE_FORMATADO}${CPF_FORMATADO} | ${TELEFONE_FORMATADO}`],
    ['um CPF só com dígitos depois', `${TELEFONE_FORMATADO}${CPF_SO_DIGITOS}`],
    ['um CPF antes', `${CPF_FORMATADO}${SEM_PARENTESES} | ${TELEFONE_FORMATADO}`],
    ['um fixo depois', `${TELEFONE_FORMATADO}${FIXO_SEM_DDD} | ${TELEFONE_FORMATADO}`],
  ])('acusa %s, sem nada no meio', (_caso, texto) => {
    const achados = dadosNoCurriculo(PT, [texto], new Set(), OPCOES);

    expect(achados.map(({ regra }) => regra)).toContain('telefone-br');
  });

  it('e o texto comum ao lado do número não acusa (controle)', () => {
    const comuns = ['25 anos', '2024', '2023 - 2024', '12/05/1999', 'São Paulo, SP', 'ramal 12'];
    const textos = comuns.flatMap((comum) => [
      `${TELEFONE_FORMATADO} / ${comum}`,
      `${comum} | ${TELEFONE_FORMATADO}`,
      `${TELEFONE_FORMATADO}\n- ${comum}`,
      `Clientes: +20\n${TELEFONE_FORMATADO}`,
    ]);

    expect(textos.filter((texto) => !escapa({ texto }))).toEqual([]);
  });
});

describe('o telefone no texto do pt.pdf e do en.pdf', () => {
  it('passa com o mesmo número nos dois, em formatos diferentes, e na cópia deles no dist/', () => {
    const pt = curriculo(`${TELEFONE_FORMATADO} | ${TELEFONE_FORMATADO}`);
    const en = curriculo(COM_O_55);

    const r = conferir({
      [PT]: pt,
      [EN]: en,
      'dist/curriculo/pt.pdf': pt,
      'dist/curriculo/en.pdf': en,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('4 PDF(s)');
    semOsNumeros(r.saida);
  });

  it.each([
    [
      'com o rótulo colado, em outro item',
      [
        { texto: 'Fone', x: 0 },
        { texto: TELEFONE_FORMATADO, x: 23 },
      ],
    ],
    [
      'partido em três itens',
      [
        { texto: TELEFONE_FORMATADO.slice(0, 10), x: 0 },
        { texto: '-', x: 50 },
        { texto: TELEFONE_FORMATADO.slice(11), x: 52 },
      ],
    ],
  ])('passa %s', (_caso, linha) => {
    const r = conferir({ [PT]: criarPdf({ paginas: [['Ivy Gabriel', linha]] }) });

    expect(r.codigo, r.saida).toBe(0);
  });

  // Cada dado ao lado do número aceito, lido no PDF de verdade: em cada página e em cada uma das
  // três leituras (os itens juntos, separados e as letras juntadas).
  it.each<[string, Parameters<typeof criarPdf>[0], string]>([
    ['um CPF', { paginas: [['Ivy Gabriel', TELEFONE_FORMATADO, CPF_FORMATADO]] }, 'cpf'],
    [
      'um CPF na segunda página',
      { paginas: [['Ivy Gabriel', TELEFONE_FORMATADO], [CPF_FORMATADO]] },
      'cpf',
    ],
    [
      'um e-mail',
      { paginas: [['Ivy Gabriel', TELEFONE_FORMATADO, EMAIL_FORA_DA_LISTA]] },
      'email-fora-da-lista',
    ],
    [
      'um fixo quebrado em duas linhas',
      {
        paginas: [
          ['Ivy Gabriel', TELEFONE_FORMATADO, `Recado: (${DDD})`, FIXO_SEM_DDD.replace('-', ' ')],
        ],
      },
      'telefone-br',
    ],
    [
      'um fixo encostado, em outro item',
      {
        paginas: [
          [
            'Ivy Gabriel',
            [
              { texto: TELEFONE_FORMATADO, x: 0 },
              { texto: FIXO_SEM_DDD, x: 70 },
            ],
          ],
        ],
      },
      'telefone-br',
    ],
    [
      'um segundo telefone com espaço entre as letras',
      { paginas: [['Ivy Gabriel', TELEFONE_FORMATADO, OUTRO_TELEFONE.split('').join(' ')]] },
      DIFERENTES,
    ],
  ])('acusa %s', (_caso, opcoes, esperado) => {
    const r = conferir({ [PT]: criarPdf(opcoes) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(esperado);
    semOsNumeros(r.saida);
  });

  it('acusa outra forma do número, e diz quais valem sem mostrar o número', () => {
    const r = conferir({ [PT]: curriculo(TELEFONE_E164) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT} (página 1): telefone-e164 (no currículo, o número só vale`);
    expect(r.saida).toContain('"(DD) 9NNNN-NNNN"');
    semOsNumeros(r.saida);
  });

  it('acusa o CPF que termina no DDD do número, quebrado em duas linhas', () => {
    const r = conferir({ [PT]: curriculo(`CPF ${CPF_SEM_O_FIM}`, SEM_PARENTESES) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT} (página 1): cpf`);
    semOsNumeros(r.saida);
  });

  it('acusa um e-mail que começa no número aceito', () => {
    const r = conferir({ [PT]: curriculo(`${TELEFONE_FORMATADO}@provedor.invalid`) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT} (página 1): email-fora-da-lista`);
    semOsNumeros(r.saida);
  });

  // O número já aceito numa linha não abre a exceção para outra forma dele em outra linha.
  it.each([
    ['só com dígitos', TELEFONE_SO_DIGITOS],
    ['com espaços em volta do hífen', TELEFONE_FORMATADO.replace('-', ' - ')],
    [
      'só com dígitos e com o rótulo colado, em outro item',
      [
        { texto: 'Fone', x: 0 },
        { texto: TELEFONE_SO_DIGITOS, x: 23 },
      ],
    ],
  ])('acusa o mesmo número em outra forma, %s, ao lado do aceito', (_caso, linha) => {
    const r = conferir({
      [PT]: criarPdf({ paginas: [['Ivy Gabriel', TELEFONE_FORMATADO, linha]] }),
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('no currículo, o número só vale como');
  });

  it('acusa um fixo sem o DDD ao lado do número aceito', () => {
    const r = conferir({ [PT]: curriculo(`${TELEFONE_FORMATADO} ou ${FIXO_SEM_DDD}`) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('fixo-sem-ddd');
  });

  it('acusa dois números diferentes, um em cada PDF, e diz os dois arquivos', () => {
    const r = conferir({ [PT]: curriculo(TELEFONE_FORMATADO), [EN]: curriculo(OUTRO_TELEFONE) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT}: ${DIFERENTES}`);
    expect(r.saida).toContain(`${EN}: ${DIFERENTES}`);
    semOsNumeros(r.saida);
  });

  it('acusa dois números diferentes em páginas do mesmo PDF', () => {
    const r = conferir({
      [PT]: criarPdf({ paginas: [['Ivy Gabriel', TELEFONE_FORMATADO], [OUTRO_TELEFONE]] }),
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT}: ${DIFERENTES}`);
    semOsNumeros(r.saida);
  });

  const comTelefone = { paginas: [['Ivy Gabriel', TELEFONE_FORMATADO]] };
  it.each([
    [
      'nas informações',
      { informacoes: { Subject: TELEFONE_FORMATADO } },
      '(metadados): telefone-br',
    ],
    [
      'no XMP',
      { xmp: XMP_COM_LOCALIZACAO.replace('1,2N', TELEFONE_FORMATADO) },
      '(metadados): telefone-br',
    ],
    ['num comentário', { comentario: TELEFONE_FORMATADO }, '(página 1): telefone-br'],
    [
      'num campo de formulário',
      { campoDeFormulario: TELEFONE_FORMATADO },
      '(página 1): telefone-br',
    ],
    ['num link tel:', { link: `tel:${TELEFONE_E164}` }, '(página 1): link-de-telefone'],
    ['num link do WhatsApp', { link: LINK_WHATSAPP }, '(página 1): link-de-telefone'],
    ['no índice', { indice: TELEFONE_FORMATADO }, '(metadados): telefone-br'],
    [
      'numa ação ao abrir',
      { abertura: { uri: `tel:${TELEFONE_E164}` } },
      '(objetos): link-de-telefone',
    ],
    [
      'num endereço aberto por uma ação, sem link de telefone',
      { abertura: { uri: `https://contato.test/${TELEFONE_FORMATADO}` } },
      '(objetos): telefone-br',
    ],
  ])('acusa o mesmo número fora do texto: %s', (_caso, opcoes, esperado) => {
    const r = conferir({ [PT]: criarPdf({ ...comTelefone, ...opcoes }) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT} ${esperado}`);
    semOsNumeros(r.saida);
  });
});

describe('o telefone em qualquer outro lugar', () => {
  const PDF = curriculo(TELEFONE_FORMATADO);
  // [arquivo, conteúdo, onde a saída acusa]
  const CASOS: Array<[string, string | Buffer, string]> = [
    ['public/curriculo/ivy.pdf', PDF, ' (página 1): telefone-br'],
    ['public/curriculo/.pt.pdf', PDF, ' (página 1): telefone-br'],
    ['public/curriculo/antigo/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['public/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['docs/public/curriculo/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['tests/fixtures/curriculo/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['dist/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['dist/assets/pt.pdf', PDF, ' (página 1): telefone-br'],
    ['conteudo/site.ts', `export const a = '${TELEFONE_FORMATADO}';\n`, ':1: telefone-br'],
    ['src/a.ts', `export const a = '${TELEFONE_FORMATADO}';\n`, ':1: telefone-br'],
    ['public/curriculo/pt.txt', `${TELEFONE_FORMATADO}\n`, ':1: telefone-br'],
    ['dist/pt/index.html', `<main>${TELEFONE_FORMATADO}</main>`, ': telefone-br'],
    ['public/midia/a.svg', `<svg><text>${TELEFONE_FORMATADO}</text></svg>`, ':1: telefone-br'],
    // A cópia no dist/ só vale igual à de public/, e aqui não há en.pdf em public/.
    ['dist/curriculo/en.pdf', PDF, ' (página 1): telefone-br'],
    ['dist/curriculo/pt.pdf', curriculo('Dev', TELEFONE_FORMATADO), ' (página 1): telefone-br'],
  ];
  let r = { codigo: null as number | null, saida: '' };
  beforeAll(() => {
    r = conferir({ [PT]: PDF, ...Object.fromEntries(CASOS) });
  }, 60_000);

  it('sai com o código de achado, sem mostrar o número', () => {
    expect(r.codigo, r.saida).toBe(1);
    semOsNumeros(r.saida);
  });

  it.each(CASOS)('acusa em %s', (arquivo, _conteudo, esperado) => {
    expect(r.saida).toContain(`  ${arquivo}${esperado}`);
  });

  it('e não no pt.pdf de public/curriculo/ (controle)', () => {
    expect(r.saida).not.toContain(`  ${PT}`);
  });
});

describe('o telefone do currículo no histórico do PR', () => {
  it('passa o commit com os dois PDFs e o mesmo número', () => {
    const raiz = repositorio();
    commitar(raiz, { [PT]: curriculo(TELEFONE_FORMATADO), [EN]: curriculo(COM_O_55) });

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 PDF(s)');
  });

  it('acusa um número que entrou e foi trocado por outro', () => {
    const raiz = repositorio();
    commitar(raiz, { [PT]: curriculo(OUTRO_TELEFONE) });
    commitar(raiz, { [PT]: curriculo(TELEFONE_FORMATADO) });

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT}: ${DIFERENTES}`);
    semOsNumeros(r.saida);
  });

  // O número que já está na main conta: sem ele, outro número entraria no histórico sozinho.
  it.each([
    ['trocado e devolvido', { [PT]: curriculo(OUTRO_TELEFONE) }, { [PT]: NA_BASE }],
    ['trocado e apagado do texto', { [PT]: curriculo(OUTRO_TELEFONE) }, { [PT]: curriculo() }],
    [
      'trocado nos dois PDFs',
      { [PT]: curriculo(OUTRO_TELEFONE) },
      { [EN]: curriculo(OUTRO_TELEFONE) },
    ],
  ])('acusa um número diferente do que está na base, %s', (_caso, primeiro, segundo) => {
    const raiz = repositorioComCurriculo();
    commitar(raiz, primeiro);
    commitar(raiz, segundo);

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT}: ${DIFERENTES}`);
    expect(r.saida).toContain(`${PT} (na base): ${DIFERENTES}`);
    semOsNumeros(r.saida);
  });

  it('passa um currículo novo com o número que está na base (controle)', () => {
    const raiz = repositorioComCurriculo();
    commitar(raiz, { [PT]: curriculo('Dev', COM_O_55), [EN]: curriculo(TELEFONE_FORMATADO) });

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 PDF(s)');
  });

  it('acusa o mesmo PDF em outro caminho do mesmo commit', () => {
    const raiz = repositorio();
    const pdf = curriculo(TELEFONE_FORMATADO);
    commitar(raiz, { [PT]: pdf, 'docs/pt.pdf': pdf });

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('docs/pt.pdf (página 1): telefone-br');
    expect(r.saida).not.toContain(PT);
  });

  // Na árvore, o gitleaks pula todo .pdf: ali quem o lê é o dados-pessoais.mjs. A medida é a do
  // histórico, com o controle abaixo.
  it('os segredos passam com o PDF comprimido, na árvore e no histórico', () => {
    const raiz = repositorio();
    commitar(raiz, { [PT]: curriculo(TELEFONE_FORMATADO) });

    const daArvore = rodar(raiz, 'segredos', 'dir');
    const doHistorico = historico(raiz, 'segredos');

    expect(daArvore.codigo, daArvore.saida).toBe(0);
    expect(doHistorico.codigo, doHistorico.saida).toBe(0);
  });

  // Controle: legível nos bytes, os segredos acusam. O programa comum comprime.
  it('os segredos acusam no histórico o PDF com o texto legível nos bytes', () => {
    const raiz = repositorio();
    const legivel = criarPdf({
      paginas: [['Ivy Gabriel', TELEFONE_FORMATADO]],
      textoDasPaginas: 'legível',
    });
    commitar(raiz, { [PT]: legivel });

    const r = historico(raiz, 'segredos');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`telefone-br em ${PT}`);
  });
});

// Os programas gravam a caixa da fonte sem compressão, e os quatro números dela podem ter a forma
// de um telefone (o Chrome, com Helvetica). Só ela sai da leitura, só nos dois currículos e só
// para a regra de telefone.
describe('a caixa da fonte do PDF nos segredos do histórico', () => {
  const CAIXA = `/FontBBox [${[
    ['-1017', '57813'],
    ['-480', '95703'],
    ['1372', '07031'],
    ['962', '40234'],
  ]
    .map((partes) => partes.join('.'))
    .join(' ')}]`;
  const doHistorico = (arquivo: string, linha: string) => {
    const raiz = repositorio();
    commitar(raiz, { [arquivo]: `%PDF-1.4\n<< /Type /FontDescriptor ${linha} >>\n` });
    return historico(raiz, 'segredos');
  };

  it.each([PT, EN])('passa em %s', (arquivo) => {
    const r = doHistorico(arquivo, CAIXA);

    expect(r.codigo, r.saida).toBe(0);
  });

  it.each([
    'public/curriculo/ivy.pdf',
    'docs/public/curriculo/pt.pdf',
    'public/curriculo/pt.pdf.txt',
  ])('acusa a mesma caixa em %s', (arquivo) => {
    const r = doHistorico(arquivo, CAIXA);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`telefone-br em ${arquivo}`);
  });

  it.each([
    ['logo antes da caixa', `${TELEFONE_FORMATADO}${CAIXA}`],
    ['logo depois da caixa', `${CAIXA}${TELEFONE_FORMATADO}`],
    ['numa caixa com um quinto número', CAIXA.replace(']', ' 5]')],
    ['numa caixa com três números', CAIXA.replace(' 962.40234', '')],
    ['numa caixa com um texto', CAIXA.replace(']', ' a]')],
    ['em outra chave', CAIXA.replace('FontBBox', 'BBox')],
  ])('acusa o telefone %s', (_caso, linha) => {
    const r = doHistorico(PT, linha);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`telefone-br em ${PT}`);
    semOsNumeros(r.saida);
  });

  it('as outras regras continuam a ler a linha inteira', () => {
    const r = doHistorico(PT, `${CAIXA} (${EMAIL_FORA_DA_LISTA})`);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`email-fora-da-lista em ${PT}`);
  });
});

// As larguras das letras saem do mesmo jeito (Skia, o do Chrome e o do Google Docs), numa lista
// que vem logo depois de /W ou /Widths (autorizado pela Lead em 2026-12-24).
describe('as larguras das letras do PDF nos segredos do histórico', () => {
  // Um trecho com a forma de um telefone: dois, quatro e quatro dígitos.
  const TRECHO = ['11', '3456', '2048'].join(' ');
  const COM_W = `/W [0 [500 0 -12.5 278] 9 [${TRECHO}] 20 28 479.98047 30 [239.74609]]`;
  const COM_WIDTHS = `/Widths [500 0 ${TRECHO} 278]`;
  const doHistorico = (arquivo: string, linha: string) => {
    const raiz = repositorio();
    commitar(raiz, { [arquivo]: `%PDF-1.4\n<< /Type /Font ${linha} >>\n` });
    return historico(raiz, 'segredos');
  };

  it.each([
    [PT, COM_W],
    [EN, COM_WIDTHS],
    [PT, `${COM_W} ${COM_WIDTHS}`],
  ])('passa em %s: %s', (arquivo, linha) => {
    const r = doHistorico(arquivo, linha);

    expect(r.codigo, r.saida).toBe(0);
  });

  it.each(['public/curriculo/ivy.pdf', 'docs/pt.pdf'])('acusa a mesma lista em %s', (arquivo) => {
    const r = doHistorico(arquivo, COM_W);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`telefone-br em ${arquivo}`);
  });

  it.each([
    ['antes da lista', `(${TELEFONE_FORMATADO}) ${COM_W}`],
    ['depois da lista', `${COM_W} (${TELEFONE_FORMATADO})`],
    ['entre duas listas', `${COM_W} (${TELEFONE_FORMATADO}) ${COM_WIDTHS}`],
    ['como um número só na lista', COM_WIDTHS.replace('500', TELEFONE_SO_DIGITOS)],
    ['como um número só na lista de dentro', COM_W.replace('500', TELEFONE_SO_DIGITOS)],
    ['com espaços na lista', COM_WIDTHS.replace('500', TELEFONE_FORMATADO.replace(/\D+/g, ' '))],
    ['formatado na lista', COM_WIDTHS.replace('500', TELEFONE_FORMATADO)],
    ['numa lista com um texto', COM_WIDTHS.replace(']', ' a]')],
    ['numa lista que não fecha', COM_WIDTHS.replace(']', '')],
    ['em outra chave', COM_WIDTHS.replace('Widths', 'Kids')],
    ['com algo entre a chave e a lista', COM_WIDTHS.replace('[', '5 [')],
  ])('acusa um telefone %s', (_caso, linha) => {
    const r = doHistorico(PT, linha);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`telefone-br em ${PT}`);
    semOsNumeros(r.saida);
  });

  it('as outras regras continuam a ler a linha inteira', () => {
    const r = doHistorico(PT, `${COM_W} (${EMAIL_FORA_DA_LISTA})`);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`email-fora-da-lista em ${PT}`);
  });
});

describe('um caminho numa mensagem', () => {
  it.each([
    [`public/cv${TELEFONE_SO_DIGITOS}.pdf`, 'public/***'],
    [`public/${DDD}/${TELEFONE_FORMATADO.slice(5)}.pdf`, 'public/***/***'],
    [`public/${EMAIL_FORA_DA_LISTA}.pdf`, 'public/***'],
    [`public/${CELULAR_SEM_DDD}ivy/${EMAIL_FORA_DA_LISTA}.pdf`, 'public/***/***'],
    ['public/curriculos/pt.pdf', 'public/curriculos/pt.pdf'],
    ['public/cv-2026.pdf', 'public/cv-2026.pdf'],
  ])('mostra %s sem o dado', (caminho, esperado) => {
    expect(caminhoParaMostrar(caminho)).toBe(esperado);
  });
});

describe('um PDF em public/ fora de curriculo/ (issue #159)', () => {
  it.each(['public/curriculos/pt.pdf', 'public/cv.PDF', 'public/midia/cv.txt'])(
    'a verificação acusa %s, mesmo sem dado pessoal',
    (arquivo) => {
      const r = conferir({ [arquivo]: criarPdf() });

      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain(`${arquivo}: PDF fora de public/curriculo/`);
    },
  );

  it('acusa também um arquivo que o .gitignore esconde, com o nome mascarado', () => {
    const r = conferir({
      '.gitignore': 'node_modules\ndist/\n*.pdf\n',
      [`public/cv-${TELEFONE_SO_DIGITOS}.pdf`]: criarPdf(),
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/***: PDF fora de public/curriculo/');
    expect(r.saida).toContain('nome de arquivo (public/***): telefone-br');
    semOsNumeros(r.saida);
  });

  it('acusa um link simbólico para um arquivo, que o .gitignore esconde', () => {
    const raiz = repositorio({ '.gitignore': 'node_modules\ndist/\n*.txt\n' });
    mkdirSync(join(raiz, 'public'));
    symlinkSync(join(raiz, 'dist/index.html'), join(raiz, 'public/leia.txt'));

    const r = rodar(raiz, 'dados-pessoais');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/leia.txt: PDF fora de public/curriculo/, ou link simbólico');
  });

  it('não mostra o número colado a uma letra no nome do arquivo', () => {
    const r = conferir({ [`public/cv${TELEFONE_SO_DIGITOS}.pdf`]: criarPdf() });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/***: PDF fora de public/curriculo/');
    semOsNumeros(r.saida);
  });

  it('nem nas outras linhas sobre o mesmo arquivo', () => {
    const r = conferir({
      [`public/cv${TELEFONE_SO_DIGITOS}.pdf`]: '%PDF-1.4\nquebrado',
      [`public/curriculo/cv${TELEFONE_SO_DIGITOS}.pdf`]: curriculo(EMAIL_FORA_DA_LISTA),
    });

    expect(r.codigo, r.saida).not.toBe(0);
    expect(r.saida).toContain('public/***: não deu para ler');
    semOsNumeros(r.saida);
  });

  it('aceita o PDF em public/curriculo/ (controle)', () => {
    const r = conferir({ [PT]: criarPdf() });

    expect(r.codigo, r.saida).toBe(0);
  });
});
