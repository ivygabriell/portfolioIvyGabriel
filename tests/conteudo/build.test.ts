// Controle positivo do conteúdo (R-04 e CONSTRAINTS.md, "Ambiente explícito"): o npm run build
// de verdade, numa cópia do projeto. A produção recusa o conteúdo de exemplo de conteudo/ e
// aceita o conteúdo limpo de tests/fixtures/conteudo/.
import { cpSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';

let projeto: Projeto;

beforeAll(() => {
  projeto = copiarProjeto();
  cpSync(resolve('conteudo'), join(projeto.raiz, 'conteudo'), { recursive: true });
});

afterAll(() => projeto.remover());

describe('npm run build com o conteúdo', () => {
  it('a produção sobre conteudo/, que é de exemplo, falha e cita o arquivo', () => {
    const r = projeto.npmRun('build', { ...PRODUCAO, CONTEUDO: '' });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'conteudo/site.ts: exemplo: conteúdo de exemplo não vai para a produção',
    );
    expect(existsSync(join(projeto.raiz, 'dist/index.html'))).toBe(false);
  });

  it('a produção sobre a fixture limpa passa', () => {
    const r = projeto.npmRun('build', PRODUCAO);

    expect(r.codigo, r.saida).toBe(0);
    expect(existsSync(join(projeto.raiz, 'dist/pt/index.html'))).toBe(true);
  });

  it('a prévia sobre conteudo/ passa', () => {
    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: '' });

    expect(r.codigo, r.saida).toBe(0);
  });

  it('a CONTEUDO fora do repositório falha antes de gerar as páginas', () => {
    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: '../conteudo' });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('CONTEUDO precisa ser uma pasta dentro do repositório');
    expect(existsSync(join(projeto.raiz, 'dist/index.html'))).toBe(false);
  });
});
