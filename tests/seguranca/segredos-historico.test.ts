// Prova da linha "Segredos" no histórico do PR: o gitleaks varre os commits da base
// até o HEAD, inclusive um segredo que entrou e saiu dentro do PR e um segredo que
// só existe no commit de merge. Intervalo vazio, base ausente e .gitleaksignore
// falham. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EMAIL_DO_GIT_DE_TESTE, TELEFONE_E164 } from '../fixtures/contato';

const SCRIPT = resolve('scripts/segredos.mjs');
const repositorios: string[] = [];

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

function commitar(raiz: string, arquivo: string, conteudo: string): void {
  writeFileSync(join(raiz, arquivo), conteudo);
  git(raiz, 'add', '-A');
  git(raiz, 'commit', '-qm', `muda ${arquivo}`);
}

// Repositório com um commit na branch "base" e a branch "trabalho" por cima.
function novoRepositorio(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'historico-'));
  repositorios.push(raiz);
  git(raiz, 'init', '-q', '-b', 'base');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  commitar(raiz, 'leia.txt', 'início\n');
  git(raiz, 'switch', '-qc', 'trabalho');
  return raiz;
}

function varrerHistorico(raiz: string, base: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'historico', '--base', base], {
    cwd: raiz,
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('segredos no histórico do PR', () => {
  it('acha um telefone que entrou e saiu dentro do PR', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'contato.txt', `fone ${TELEFONE_E164}\n`);
    commitar(raiz, 'contato.txt', 'fone removido\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('acha um telefone que só existe no commit de merge e saiu depois', () => {
    const raiz = novoRepositorio();
    git(raiz, 'switch', '-qc', 'lateral', 'base');
    commitar(raiz, 'lateral.txt', 'lado\n');
    git(raiz, 'switch', '-q', 'trabalho');
    commitar(raiz, 'trabalho.txt', 'trabalho\n');
    git(raiz, 'merge', '-q', '--no-ff', '--no-commit', 'lateral');
    writeFileSync(join(raiz, 'contato.txt'), `fone ${TELEFONE_E164}\n`);
    git(raiz, 'add', '-A');
    git(raiz, 'commit', '-qm', 'merge com o telefone');
    commitar(raiz, 'contato.txt', 'fone removido\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('passa com commits limpos', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'soma.txt', 'a + b\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 commit');
  });

  it('falha quando o intervalo está vazio', () => {
    const raiz = novoRepositorio();

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('vazio');
  });

  it('falha quando a base não existe', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'soma.txt', 'a + b\n');

    const r = varrerHistorico(raiz, 'origin/main');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não existe');
  });

  it('falha quando o repositório tem um .gitleaksignore', () => {
    const raiz = novoRepositorio();
    commitar(raiz, '.gitleaksignore', 'abc:contato.txt:telefone-e164:1\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('.gitleaksignore');
  });
});
