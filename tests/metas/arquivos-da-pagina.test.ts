// Prova de que cada página carrega o script das ilhas e a folha de estilo do próprio build:
// sem eles, a página abre, mas as ilhas não aparecem.
import { describe, expect, it } from 'vitest';
import { conferirArquivosDaPagina } from '../../scripts/conferir-arquivos-da-pagina.mjs';

const SCRIPT = '<script type="module" src="/assets/a-1.js"></script>';
const ESTILO = '<link rel="stylesheet" href="/assets/b-1.css">';
const TAMANHOS: Record<string, number> = { '/assets/a-1.js': 10, '/assets/b-1.css': 10 };

const conferir = (html: string, tamanhos = TAMANHOS) =>
  conferirArquivosDaPagina(html, (caminho) => tamanhos[caminho] ?? 0);

it('aceita a página com os dois arquivos', () => {
  expect(conferir(ESTILO + SCRIPT)).toEqual([]);
});

it('não procura no dist/ o que é de outro endereço', () => {
  const medicao = '<script type="module" src="https://exemplo.test/a.js"></script>';
  expect(conferir(ESTILO + SCRIPT + medicao)).toEqual([]);
});

describe('acusa', () => {
  it.each([
    ['a página sem script', ESTILO, 'sem script em /assets/'],
    ['a página sem folha de estilo', SCRIPT, 'sem folha de estilo em /assets/'],
    ['o script que o navegador não roda', ESTILO + SCRIPT.replace('module', 'x'), 'sem script'],
    ['o script dentro de um template', `${ESTILO}<template>${SCRIPT}</template>`, 'sem script'],
    ['o script fora de /assets/', ESTILO + SCRIPT.replace('/assets/', '/'), 'sem script'],
    ['o script que não existe', ESTILO + SCRIPT.replace('a-1', 'x'), '/assets/x.js não existe'],
    ['a folha que não existe', SCRIPT + ESTILO.replace('b-1', 'x'), '/assets/x.css não existe'],
    [
      'um segundo script que não existe',
      ESTILO + SCRIPT + SCRIPT.replace('a-1', 'x'),
      '/assets/x.js não existe',
    ],
  ])('%s', (_caso, html, motivo) => {
    expect(conferir(html)).toContainEqual(expect.stringContaining(motivo));
  });

  it('o script vazio', () => {
    expect(conferir(ESTILO + SCRIPT, { ...TAMANHOS, '/assets/a-1.js': 0 })).toEqual([
      '/assets/a-1.js não existe ou está vazio',
    ]);
  });
});
