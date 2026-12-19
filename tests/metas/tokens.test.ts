// Prova do gerador do tokens.css: cada token vira uma propriedade CSS, um arquivo ruim
// falha com o nome do token, e o tokens.css do repositório é o que o gerador faz.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { gerarTokens } from '../../scripts/tokens.mjs';

describe('gerarTokens', () => {
  it('escreve uma propriedade por token, com os grupos no nome', () => {
    const css = gerarTokens({
      espaco: { curto: { $type: 'dimension', $value: '4px' }, 'bem-longo': { $value: '2rem' } },
      camada: { $value: 10 },
    });
    expect(css).toContain(
      ':root {\n  --espaco-curto: 4px;\n  --espaco-bem-longo: 2rem;\n  --camada: 10;\n}\n',
    );
  });

  it('ignora a descrição e o tipo de um grupo', () => {
    const css = gerarTokens({
      espaco: { $type: 'dimension', $description: 'x', a: { $value: 0 } },
    });
    expect(css).toContain(':root {\n  --espaco-a: 0;\n}\n');
  });

  it.each([
    ['o arquivo sem nenhum token', {}, 'nenhum token'],
    ['um grupo sem nenhum token', { espaco: { $type: 'dimension' } }, 'nenhum token'],
    ['uma lista no lugar do objeto', [], 'nenhum token'],
    ['um valor solto', { espaco: '4px' }, 'espaco'],
    ['um valor que não é texto nem número', { espaco: { $value: { valor: 4 } } }, 'espaco'],
    ['um nome com espaço', { 'meu espaco': { $value: '4px' } }, 'meu espaco'],
    ['um valor vazio', { espaco: { $value: ' ' } }, 'espaco'],
    ['um valor que fecha a regra', { espaco: { $value: '0; } body { margin: 0' } }, 'espaco'],
    ['um valor com url()', { fundo: { $value: 'URL(//evil.com/a.png)' } }, 'fundo'],
    [
      'um valor com url() depois de uma quebra de linha',
      { fundo: { $value: '0\nurl(a)' } },
      'fundo',
    ],
    ['um valor com comentário', { espaco: { $value: '0 /*' } }, 'espaco'],
    ['uma referência a outro token', { espaco: { $value: '{outro.token}' } }, 'espaco'],
    [
      'dois tokens com o mesmo nome de propriedade',
      { 'a-b': { c: { $value: 1 } }, a: { 'b-c': { $value: 2 } } },
      '--a-b-c',
    ],
  ])('recusa %s', (_caso, tokens, trecho) => {
    expect(() => gerarTokens(tokens)).toThrow(trecho);
  });
});

describe('npm run tokens', () => {
  const pastas: string[] = [];

  function gerarEm(tokens: string): { codigo: number | null; saida: string; css: () => string } {
    const raiz = mkdtempSync(join(tmpdir(), 'tokens-'));
    pastas.push(raiz);
    mkdirSync(join(raiz, 'src/estilos'), { recursive: true });
    writeFileSync(join(raiz, 'src/estilos/tokens.json'), tokens);
    const r = spawnSync(process.execPath, [resolve('scripts/tokens.mjs')], {
      cwd: raiz,
      encoding: 'utf8',
    });
    return {
      codigo: r.status,
      saida: `${r.stdout}${r.stderr}`,
      css: () => readFileSync(join(raiz, 'src/estilos/tokens.css'), 'utf8'),
    };
  }

  afterEach(() => {
    for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
  });

  it('grava o tokens.css', () => {
    const r = gerarEm('{ "a": { "$value": "1px" } }');
    expect(r.codigo, r.saida).toBe(0);
    expect(r.css()).toContain('--a: 1px;');
  });

  it('falha com o motivo quando o arquivo não é JSON', () => {
    const r = gerarEm('{');
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/estilos/tokens.json');
  });

  it('o tokens.css do repositório está em dia com o tokens.json', () => {
    const tokens: unknown = JSON.parse(readFileSync('src/estilos/tokens.json', 'utf8'));
    expect(readFileSync('src/estilos/tokens.css', 'utf8')).toBe(gerarTokens(tokens));
  });
});
