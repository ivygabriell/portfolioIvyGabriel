// Leitura do .github/workflows/ci.yml para as provas das metas, sem biblioteca de YAML: o
// arquivo segue um recuo fixo (jobs com 2 espaços, as chaves do job com 4, os passos com 6 e
// as chaves do passo com 8).
import { readFileSync } from 'node:fs';

export const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

/** Os jobs, pelo id, cada um com o texto dele (as linhas com 4 ou mais espaços de recuo). */
export function jobsDe(texto: string): Record<string, string> {
  const [, corpo = ''] = texto.split(/^jobs:\n/m);
  return Object.fromEntries(
    [...corpo.matchAll(/^ {2}([\w-]+):\n((?:(?: {4}.*)?\n)*)/gm)].map((m) => [m[1], m[2]]),
  );
}

/** O texto de um job; falha se ele não existe. */
export function job(id: string, texto = ci): string {
  const encontrado = jobsDe(texto)[id];
  if (encontrado === undefined) throw new Error(`o CI não tem o job "${id}"`);
  return encontrado;
}

/** Os passos de um job, na ordem, cada um começando pela primeira chave dele. */
export function passosDe(textoDoJob: string): string[] {
  return textoDoJob.split(/\n {6}- /).slice(1);
}

/** O env de um passo, pelas linhas do bloco env dele. */
export const envDe = (passo: string) =>
  Object.fromEntries([...passo.matchAll(/^ {10}([A-Z_]+): (.+)$/gm)].map((m) => [m[1], m[2]]));

/** O bloco "run: |" de um passo, sem o recuo. */
export function blocoRun(passo: string): string {
  const [, bloco = ''] = /^ {8}run: \|\n((?:(?: {10}.*)?\n)*)/m.exec(passo) ?? [];
  return bloco.replace(/^ {10}/gm, '');
}
