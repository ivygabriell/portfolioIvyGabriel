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
import { dadosNasLinhas } from '../../scripts/regras-de-dados-pessoais.mjs';
import {
  EMAIL_DO_GIT_DE_TESTE,
  EMAIL_FORA_DA_LISTA,
  LINK_WHATSAPP,
  MESMO_TELEFONE_EM_OUTROS_FORMATOS,
  OUTRO_TELEFONE,
  TELEFONE_DE_OUTRO_PAIS,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
} from '../fixtures/contato';
import { criarPdf, XMP_COM_LOCALIZACAO } from '../fixtures/documentos';
import { CELULAR_SEM_DDD, CPF_FORMATADO, FIXO_SEM_DDD } from '../fixtures/pessoais';

const PT = 'public/curriculo/pt.pdf';
const EN = 'public/curriculo/en.pdf';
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

describe('o telefone numa linha do currículo', () => {
  const ler = (linhas: string[], telefones?: Set<string>) =>
    dadosNasLinhas(PT, linhas, { publicado: true, ...(telefones && { telefones }) }).map(
      ({ regra }) => regra,
    );

  it.each([
    TELEFONE_FORMATADO,
    TELEFONE_SO_DIGITOS,
    TELEFONE_E164,
    ...MESMO_TELEFONE_EM_OUTROS_FORMATOS,
  ])('aceita %s, e guarda o mesmo número', (telefone) => {
    const telefones = new Set<string>();

    expect(ler([`Telefone: ${telefone} | São Paulo`], telefones)).toEqual([]);
    expect([...telefones]).toEqual([TELEFONE_SO_DIGITOS]);
  });

  it.each([TELEFONE_FORMATADO, TELEFONE_E164])('sem a exceção, acusa %s (controle)', (telefone) => {
    expect(ler([`Telefone: ${telefone}`])).toContain('telefone-br');
  });

  it('aceita um fixo com o DDD', () => {
    const telefones = new Set<string>();

    expect(ler([`Telefone: (20) ${FIXO_SEM_DDD}`], telefones)).toEqual([]);
    expect(telefones.size).toBe(1);
  });

  it('aceita o fim do número já guardado, sem o DDD (a segunda linha de um número quebrado)', () => {
    expect(ler([CELULAR_SEM_DDD], new Set([TELEFONE_SO_DIGITOS]))).toEqual([]);
    expect(ler([TELEFONE_FORMATADO.slice(5)], new Set([TELEFONE_SO_DIGITOS]))).toEqual([]);
  });

  // O segundo número escrito só com o fim: a contagem não o vê, então ele acusa.
  it.each(['/', ' / ', ', ', '; ', ' ou ', ' e ', ' or ', ' and ', ' a '])(
    'acusa o fim de um segundo número depois de "%s"',
    (separador) => {
      expect(ler([`${TELEFONE_FORMATADO}${separador}4322`], new Set())).toContain('telefone-br');
    },
  );

  it.each(['/22', ' / 22', '-4322', ' - 4322'])('acusa também "%s"', (fim) => {
    expect(ler([`${TELEFONE_FORMATADO}${fim}`], new Set())).toContain('telefone-br');
  });

  it.each([' | 2024', ' - ramal 12', ', 25 anos', ' e 2 idiomas'])(
    'aceita "%s" depois do número (controle)',
    (depois) => {
      expect(ler([`${TELEFONE_FORMATADO}${depois}`], new Set())).toEqual([]);
    },
  );

  it.each(['+1 ', '+351 ', '+44-'])('acusa o número depois do código de outro país, %s', (pais) => {
    expect(ler([`${pais}${TELEFONE_FORMATADO}`], new Set())).toContain('telefone-br');
  });

  it('guarda os dois números de uma linha', () => {
    const telefones = new Set<string>();

    expect(ler([`${TELEFONE_FORMATADO} ${OUTRO_TELEFONE}`], telefones)).toEqual([]);
    expect(telefones.size).toBe(2);
  });

  it.each([
    ['um celular sem o DDD', CELULAR_SEM_DDD, 'celular-sem-ddd'],
    ['um celular sem o DDD, com hífen', TELEFONE_FORMATADO.slice(5), 'telefone-br'],
    ['um fixo sem o DDD', FIXO_SEM_DDD, 'fixo-sem-ddd'],
    [
      'um fixo sem o DDD ao lado do aceito',
      `${TELEFONE_FORMATADO} e ${FIXO_SEM_DDD}`,
      'fixo-sem-ddd',
    ],
    ['um telefone de outro país', TELEFONE_DE_OUTRO_PAIS, 'telefone-e164'],
    ['um link tel:', `tel:${TELEFONE_E164}`, 'link-de-telefone'],
    ['um link do WhatsApp', LINK_WHATSAPP, 'whatsapp-com-numero'],
    ['um CPF ao lado do aceito', `${TELEFONE_FORMATADO} ${CPF_FORMATADO}`, 'cpf'],
    [
      'um e-mail ao lado do aceito',
      `${TELEFONE_FORMATADO} ${EMAIL_FORA_DA_LISTA}`,
      'email-fora-da-lista',
    ],
  ])('continua acusando %s', (_caso, texto, regra) => {
    expect(ler([texto], new Set())).toContain(regra);
  });
});

describe('o telefone no texto do pt.pdf e do en.pdf', () => {
  it('passa com o mesmo número nos dois, em formatos diferentes, e na cópia deles no dist/', () => {
    const pt = curriculo(`${TELEFONE_FORMATADO} | ${TELEFONE_FORMATADO}`);
    const en = curriculo(TELEFONE_E164);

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
    ['com espaço entre as letras', TELEFONE_FORMATADO.split('').join(' ')],
  ])('passa %s', (_caso, linha) => {
    const r = conferir({ [PT]: criarPdf({ paginas: [['Ivy Gabriel', linha]] }) });

    expect(r.codigo, r.saida).toBe(0);
  });

  it('passa quebrado em duas linhas, depois do DDD', () => {
    const r = conferir({
      [PT]: curriculo(TELEFONE_FORMATADO.slice(0, 4), TELEFONE_FORMATADO.slice(5)),
    });

    expect(r.codigo, r.saida).toBe(0);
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
    commitar(raiz, { [PT]: curriculo(TELEFONE_FORMATADO), [EN]: curriculo(TELEFONE_E164) });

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
