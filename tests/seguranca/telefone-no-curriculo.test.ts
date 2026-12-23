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
  dadosNaLinha,
  dadosNasLinhas,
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
} from '../fixtures/pessoais';

const PT = 'public/curriculo/pt.pdf';
const EN = 'public/curriculo/en.pdf';
// A mesma forma, com o +55 e sem os parênteses.
const COM_O_55 = TELEFONES_NA_FORMA_ACEITA[3] as string;
const DIFERENTES = 'telefones diferentes';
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

  it.each(['0', 'a', '_'])('não troca o número com "%s" colado no fim', (colado) => {
    const telefones = new Set<string>();

    trocarTelefones(`${TELEFONE_FORMATADO}${colado}`, telefones);

    expect(telefones.size).toBe(0);
  });

  it.each([TELEFONE_FORMATADO, `+55${TELEFONE_FORMATADO}`])(
    'aceita %s sem o espaço junto dos parênteses',
    (telefone) => {
      const telefones = new Set<string>();

      trocarTelefones(telefone.replace(' ', ''), telefones);

      expect([...telefones]).toEqual([TELEFONE_SO_DIGITOS]);
    },
  );

  it('guarda os dois números de uma linha', () => {
    const telefones = new Set<string>();

    trocarTelefones(`${TELEFONE_FORMATADO} ${OUTRO_TELEFONE}`, telefones);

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
    const trocadas = texto.split('\n').map((linha) => trocarTelefones(linha, telefones));
    return dadosNasLinhas(PT, trocadas, OPCOES).length === 0 && telefones.size < 2;
  };

  it('cada dado acusa sozinho (controle)', () => {
    expect(DADOS.filter((dado) => !acusa(dado))).toEqual([]);
    expect(casos.length).toBeGreaterThan(4000);
  });

  it('nenhum escapa, antes ou depois do número, com qualquer separador', () => {
    expect(casos.filter(escapa).map(({ texto }) => texto)).toEqual([]);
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
        { texto: '-', x: 58 },
        { texto: TELEFONE_FORMATADO.slice(11), x: 62 },
      ],
    ],
    ['com espaço entre as letras', TELEFONE_FORMATADO.split('').join(' ')],
  ])('passa %s', (_caso, linha) => {
    const r = conferir({ [PT]: criarPdf({ paginas: [['Ivy Gabriel', linha]] }) });

    expect(r.codigo, r.saida).toBe(0);
  });

  it('acusa outra forma do número, e diz quais valem sem mostrar o número', () => {
    const r = conferir({ [PT]: curriculo(TELEFONE_E164) });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${PT} (página 1): telefone-e164 (no currículo, o número só vale`);
    expect(r.saida).toContain('"(DD) 9NNNN-NNNN"');
    semOsNumeros(r.saida);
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

  it('acusa o mesmo PDF em outro caminho do mesmo commit', () => {
    const raiz = repositorio();
    const pdf = curriculo(TELEFONE_FORMATADO);
    commitar(raiz, { [PT]: pdf, 'docs/pt.pdf': pdf });

    const r = historico(raiz);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('docs/pt.pdf (página 1): telefone-br');
    expect(r.saida).not.toContain(PT);
  });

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
    semOsNumeros(r.saida);
  });

  it('aceita o PDF em public/curriculo/ (controle)', () => {
    const r = conferir({ [PT]: criarPdf() });

    expect(r.codigo, r.saida).toBe(0);
  });
});
