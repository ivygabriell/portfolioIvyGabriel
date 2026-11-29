// Onde ficam as aprovações que a pessoa escreveu (decisão 027 do método).
// O arquivo mora no diretório comum do Git (fora do que é versionado) e é o mesmo para todas as worktrees.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { join, resolve } from 'node:path';

export const NOME_REGISTRO = 'aprovacoes-registradas.json';

export function caminhoRegistro(raiz) {
  const r = spawnSync('git', ['rev-parse', '--git-common-dir'], { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) return null;
  return join(resolve(raiz, r.stdout.trim()), NOME_REGISTRO);
}

export function lerRegistro(raiz) {
  const caminho = caminhoRegistro(raiz);
  if (!caminho || !existsSync(caminho)) return [];
  try { return JSON.parse(readFileSync(caminho, 'utf8')); } catch { return []; }
}

export function gravarRegistro(raiz, aprovacoes) {
  const caminho = caminhoRegistro(raiz);
  if (!caminho) return false;
  writeFileSync(caminho, `${JSON.stringify(aprovacoes, null, 2)}\n`);
  return true;
}

export function avaliarPr(raiz, numero) {
  const r = spawnSync(process.execPath, [join(raiz, 'processo', 'scripts', 'politica-de-integracao.mjs'), '--pr', String(numero)], { encoding: 'utf8', env: process.env });
  if (!r.stdout) return { falha: (r.stderr || 'sem resposta').trim() };
  try { return JSON.parse(r.stdout); } catch { return { falha: r.stdout.trim() }; }
}

export function lerEntrada() {
  try { return JSON.parse(readFileSync(0, 'utf8') || '{}'); } catch { return {}; }
}
