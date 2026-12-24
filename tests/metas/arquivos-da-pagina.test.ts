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

describe('a imagem de prévia do link (R-07)', () => {
  const comImagem = (nome: string) =>
    `${ESTILO}${SCRIPT}<meta property="og:image" content="https://previa.test/midia/${nome}">`;
  const TAMANHOS_COM_IMAGEM = { ...TAMANHOS, '/midia/a.png': 10 };

  it('aceita a que existe', () => {
    expect(conferir(comImagem('a.png'), TAMANHOS_COM_IMAGEM)).toEqual([]);
  });

  it('acusa a que não existe', () => {
    expect(conferir(comImagem('b.png'), TAMANHOS_COM_IMAGEM)).toEqual([
      '/midia/b.png não existe ou está vazio',
    ]);
  });

  it.each([
    'name="twitter:image"',
    'property="twitter:image"',
    'name="og:image"',
    'property="og:image:url"',
    'property="og:image:secure_url"',
    'name="twitter:image:src"',
    'property=" OG:image "',
  ])('acusa a que não existe em %s', (atributo) => {
    const html = comImagem('b.png').replace('property="og:image"', atributo);
    expect(conferir(html, TAMANHOS_COM_IMAGEM)).toHaveLength(1);
  });

  it('acusa uma vez só a imagem que as duas etiquetas pedem', () => {
    const html = `${comImagem('b.png')}<meta name="twitter:image" content="https://previa.test/midia/b.png">`;
    expect(conferir(html, TAMANHOS_COM_IMAGEM)).toEqual(['/midia/b.png não existe ou está vazio']);
  });

  it('deixa o endereço inválido para a conferência dos endereços', () => {
    const html = comImagem('a.png').replace('https://previa.test', '');
    expect(conferir(html, TAMANHOS_COM_IMAGEM)).toEqual([]);
  });
});
