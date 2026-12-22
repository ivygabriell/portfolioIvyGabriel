// Leitura do .github/workflows/ci.yml para as provas das metas, sem biblioteca de YAML: o
// arquivo segue um recuo fixo (jobs com 2 espaços, as chaves do job com 4, os passos com 6 e
// as chaves do passo com 8). A leitura falha fechada: uma linha depois de "jobs:" que não é
// vazia, comentário, cabeçalho de job ("  id:", sem mais nada) nem corpo de job (4 espaços
// ou mais) lança erro, para nenhum job nem passo ficar fora do que os testes leem.
import { readFileSync } from 'node:fs';

export const ci = readFileSync('.github/workflows/ci.yml', 'utf8');

/** Os jobs, pelo id, cada um com o texto dele (as linhas depois do cabeçalho). */
export function jobsDe(texto: string): Record<string, string> {
  const [, corpo, ...outros] = texto.split(/^jobs:\n/m);
  if (corpo === undefined) throw new Error('o CI não tem "jobs:" no começo de uma linha');
  if (outros.length > 0) throw new Error('o CI tem mais de um "jobs:" no começo de uma linha');
  const jobs: Record<string, string> = {};
  let atual: string | undefined;
  for (const linha of corpo.replace(/\n$/, '').split('\n')) {
    const cabecalho = /^ {2}([\w-]+):$/.exec(linha);
    if (cabecalho?.[1] !== undefined) {
      if (cabecalho[1] in jobs) throw new Error(`job repetido no CI: ${cabecalho[1]}`);
      atual = cabecalho[1];
      jobs[atual] = '';
    } else if (/^\s*(#.*)?$/.test(linha)) {
      if (atual !== undefined) jobs[atual] += `${linha}\n`;
    } else if (/^ {4}/.test(linha) && atual !== undefined) jobs[atual] += `${linha}\n`;
    else throw new Error(`linha do CI fora do padrão de leitura dos testes: "${linha}"`);
  }
  return jobs;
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

/** O nome de cada passo, ou a action dele quando não tem nome. */
export function nomesDosPassos(textoDoJob: string): string[] {
  return passosDe(textoDoJob).map(
    (passo) => /^name: (.+)$/m.exec(passo)?.[1] ?? /^uses: ([\w/-]+)@/m.exec(passo)?.[1] ?? '?',
  );
}

/** O env de um passo, pelas linhas do bloco env dele. */
export const envDe = (passo: string) =>
  Object.fromEntries([...passo.matchAll(/^ {10}([A-Z_]+): (.+)$/gm)].map((m) => [m[1], m[2]]));

/** O bloco "run: |" de um passo, sem o recuo. */
export function blocoRun(passo: string): string {
  const [, bloco = ''] = /^ {8}run: \|\n((?:(?: {10}.*)?\n)*)/m.exec(passo) ?? [];
  return bloco.replace(/^ {10}/gm, '');
}
