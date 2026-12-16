// Prova do piso "Nenhum teste pulado ou isolado" em tempo de execução: o lint não
// vê um skip() pelo contexto, um describe.serial.only nem um skip por apelido, mas o
// relatório JSON do Vitest vê. Um teste marcado para falhar aparece como aprovado e
// fica com o lint (tests/metas/piso.test.ts). O formato dos relatórios abaixo é o que o Vitest 5
// escreve com --reporter=json (conferido num run real com skip() e test.todo).
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/testes-pulados.mjs');
const pastas: string[] = [];

function relatorio(conteudo: string): string {
  const pasta = mkdtempSync(join(tmpdir(), 'pulados-'));
  pastas.push(pasta);
  const caminho = join(pasta, 'vitest.json');
  writeFileSync(caminho, conteudo);
  return caminho;
}

function json(resultados: Array<{ title: string; status: string }>, extras = {}): string {
  return JSON.stringify({
    numTotalTests: resultados.length,
    numPendingTests: resultados.filter((r) => r.status === 'skipped').length,
    numTodoTests: resultados.filter((r) => r.status === 'todo').length,
    success: true,
    testResults: [{ name: '/repo/tests/a.test.ts', assertionResults: resultados }],
    ...extras,
  });
}

function conferir(caminho: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, '--relatorio', caminho], { encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

describe('testes pulados no relatório do Vitest', () => {
  it('falha com um teste pulado em tempo de execução', () => {
    const caminho = relatorio(
      json([
        { title: 'abre o menu', status: 'skipped' },
        { title: 'passa', status: 'passed' },
      ]),
    );
    const r = conferir(caminho);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('abre o menu');
  });

  it('falha com um teste todo', () => {
    const caminho = relatorio(
      json([
        { title: 'depois', status: 'todo' },
        { title: 'passa', status: 'passed' },
      ]),
    );
    const r = conferir(caminho);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('depois');
  });

  it('falha quando só a contagem de pendentes acusa', () => {
    const caminho = relatorio(json([{ title: 'passa', status: 'passed' }], { numPendingTests: 1 }));
    const r = conferir(caminho);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('não rodaram');
  });

  it('passa quando todos os testes rodaram', () => {
    const caminho = relatorio(
      json([
        { title: 'um', status: 'passed' },
        { title: 'dois', status: 'passed' },
      ]),
    );
    const r = conferir(caminho);
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 teste(s)');
  });

  it('falha quando nenhum teste rodou', () => {
    const r = conferir(relatorio(json([])));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('nenhum teste rodou');
  });

  it('falha quando o relatório não existe', () => {
    const r = conferir(join(tmpdir(), 'pulados-nao-existe.json'));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não existe');
  });

  it('falha quando o relatório não é JSON', () => {
    const r = conferir(relatorio('{ quebrado'));
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é JSON');
  });
});
