// Prova das buscas que completam o ESLint (CONSTRAINTS.md): set:html nos .astro
// ("Texto como texto"), comentários que tiram linhas da cobertura e o comentário
// que pede ao gitleaks para ignorar uma linha (piso), .gitleaksignore (piso) e o
// <script> de um .astro que só importa um módulo ("Cobertura").
// Os trechos proibidos são montados em tempo de execução, para este arquivo não
// ser um achado. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/buscas-do-piso.mjs');
const repositorios: string[] = [];

const SET_HTML = ['set', 'html'].join(':');
const IGNORAR_ISTANBUL = ['istanbul', 'ignore', 'next'].join(' ');
const IGNORAR_V8 = ['v8', 'ignore', 'next'].join(' ');
const IGNORAR_C8 = ['c8', 'ignore', 'next'].join(' ');
const PERMITIR_GITLEAKS = ['gitleaks', 'allow'].join(':');

function repositorio(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'buscas-'));
  repositorios.push(raiz);
  spawnSync('git', ['init', '-q'], { cwd: raiz });
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
  return raiz;
}

function buscar(raiz: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('buscas do piso: o que viola', () => {
  it('acha set:html num .astro', () => {
    const r = buscar(repositorio({ 'src/pages/a.astro': `<p ${SET_HTML}={t} />\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it('acha o comentário do istanbul que tira linha da cobertura', () => {
    const r = buscar(
      repositorio({ 'src/a.ts': `/* ${IGNORAR_ISTANBUL} */\nexport const a = 1;\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário do v8 que tira linha da cobertura', () => {
    const r = buscar(
      repositorio({ 'src/a.ts': `/* ${IGNORAR_V8} -- @preserve */\nexport const a = 1;\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário do c8 que tira linha da cobertura', () => {
    const r = buscar(repositorio({ 'src/a.ts': `/* ${IGNORAR_C8} */\nexport const a = 1;\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário que pede ao gitleaks para ignorar a linha', () => {
    const r = buscar(
      repositorio({ 'scripts/a.mjs': `export const a = 1; // ${PERMITIR_GITLEAKS}\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('scripts/a.mjs:1');
  });

  it('acha um .gitleaksignore', () => {
    const r = buscar(repositorio({ '.gitleaksignore': 'abc:src/a.ts:regra:1\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('.gitleaksignore');
  });

  it('acha um <script> de .astro com código além do import', () => {
    const astro =
      "<script>\n  import { iniciar } from '../conversa/iniciar';\n  iniciar();\n</script>\n";
    const r = buscar(repositorio({ 'src/pages/a.astro': astro }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it('acha um <script> de .astro com atributo', () => {
    const astro = "<script is:inline>\n  import '../conversa/iniciar';\n</script>\n";
    const r = buscar(repositorio({ 'src/pages/a.astro': astro }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });
});

describe('buscas do piso: o que passa', () => {
  it('aceita um .astro com expressão e um <script> que só importa', () => {
    const astro =
      "---\nconst t = 'oi';\n---\n\n<p>{t}</p>\n<script>\n  import '../conversa/iniciar';\n  import { b } from './b';\n</script>\n";
    const r = buscar(
      repositorio({ 'src/pages/a.astro': astro, 'src/a.ts': 'export const a = 1;\n' }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('não procura nos documentos em Markdown, que citam os trechos ao explicar a regra', () => {
    const r = buscar(repositorio({ 'CONSTRAINTS.md': `Proibido: \`${PERMITIR_GITLEAKS}\`.\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('buscas do piso: erro da ferramenta', () => {
  it('falha fora de um repositório Git', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'buscas-sem-git-'));
    repositorios.push(raiz);
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(2);
  });
});
