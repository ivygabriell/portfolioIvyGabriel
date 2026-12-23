// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { iniciar, type Janela } from './navegador';

interface JanelaDeTeste extends Janela {
  /** Para onde a raiz mandou o navegador. */
  readonly destinos: string[];
  /** Muda a âncora e avisa, como o navegador. */
  trocarAncora: (nova: string) => void;
}

function janela(linguas: readonly string[], hash = ''): JanelaDeTeste {
  const destinos: string[] = [];
  const ouvintes: Array<() => void> = [];
  const location = {
    hash,
    replace: (destino: string) => {
      destinos.push(destino);
    },
  };
  return {
    destinos,
    navigator: { languages: linguas },
    location,
    addEventListener: (_tipo, ouvinte) => {
      ouvintes.push(ouvinte);
    },
    trocarAncora: (nova) => {
      location.hash = nova;
      for (const ouvinte of ouvintes) ouvinte();
    },
  };
}

// Um link com os atributos dados, dentro de `pai`.
function link(pai: HTMLElement, href: string, atributos: Record<string, string> = {}) {
  const a = document.createElement('a');
  a.setAttribute('href', href);
  for (const [nome, valor] of Object.entries(atributos)) a.setAttribute(nome, valor);
  pai.append(a);
  return a;
}

afterEach(() => {
  document.body.replaceChildren();
  delete document.documentElement.dataset.parada;
});

describe('na raiz', () => {
  function raiz(): void {
    const nav = document.createElement('nav');
    nav.setAttribute('data-escolher-idioma', '');
    link(nav, '/pt/');
    link(nav, '/en/');
    document.body.append(nav);
  }

  it('leva o navegador em pt-BR ao português', () => {
    raiz();
    const j = janela(['pt-BR', 'en']);

    iniciar(document, j);

    expect(j.destinos).toEqual(['/pt/']);
  });

  it('leva o navegador em fr-FR ao inglês', () => {
    raiz();
    const j = janela(['fr-FR', 'pt-BR']);

    iniciar(document, j);

    expect(j.destinos).toEqual(['/en/']);
  });

  // R-02: todo redirecionamento vai para um caminho fixo, nunca montado a partir do endereço.
  it.each(['#//evil.com', '#projetos', '#javascript:alert(1)'])(
    'com a âncora %s na raiz, vai ao início fixo, sem a âncora',
    (ancora) => {
      raiz();
      const j = janela(['pt-BR'], ancora);

      iniciar(document, j);

      expect(j.destinos).toEqual(['/pt/']);
    },
  );

  it('sem idioma do navegador, fica na raiz com os dois links', () => {
    raiz();
    const j = janela([]);

    iniciar(document, j);

    expect(j.destinos).toEqual([]);
  });

  // O fontes.css só pede as fontes do site na raiz marcada como parada.
  it('sem idioma do navegador, marca a raiz como parada', () => {
    raiz();

    iniciar(document, janela([]));

    expect(document.documentElement.dataset.parada).toBe('');
  });

  it('quando salta, não marca a raiz como parada', () => {
    raiz();

    iniciar(document, janela(['pt-BR']));

    expect(document.documentElement.dataset.parada).toBeUndefined();
  });
});

describe('fora da raiz', () => {
  it('não leva a lugar nenhum', () => {
    link(document.body, '/en/', { 'data-trocar-idioma': '' });
    const j = janela(['pt-BR']);

    iniciar(document, j);

    expect(j.destinos).toEqual([]);
  });
});

describe('link de idioma', () => {
  function links(): HTMLAnchorElement[] {
    const cabecalho = document.createElement('header');
    const rodape = document.createElement('footer');
    document.body.append(cabecalho, rodape);
    return [
      link(cabecalho, '/en/', { 'data-trocar-idioma': '' }),
      link(rodape, '/en/', { 'data-trocar-idioma': '' }),
      link(document.body, '/pt/'),
    ];
  }

  it('leva à seção da âncora com que a página abriu, no cabeçalho e no rodapé', () => {
    const [cabecalho, rodape, outro] = links();

    iniciar(document, janela(['pt-BR'], '#projetos'));

    expect(cabecalho?.getAttribute('href')).toBe('/en/#projetos');
    expect(rodape?.getAttribute('href')).toBe('/en/#projetos');
    expect(outro?.getAttribute('href')).toBe('/pt/');
  });

  it('acompanha a troca de seção', () => {
    const [cabecalho] = links();
    const j = janela(['pt-BR'], '#projetos');
    iniciar(document, j);

    j.trocarAncora('#contato');

    expect(cabecalho?.getAttribute('href')).toBe('/en/#contato');
  });

  it('recusa a âncora que não é de seção e fica no início', () => {
    const [cabecalho] = links();

    iniciar(document, janela(['pt-BR'], '#//evil.com'));

    expect(cabecalho?.getAttribute('href')).toBe('/en/');
  });
});

it('ao carregar, roda na página de verdade', async () => {
  link(document.body, '/en/', { 'data-trocar-idioma': '' });
  window.location.hash = '#habilidades';
  vi.resetModules();

  await import('./navegador');

  expect(document.querySelector('a')?.getAttribute('href')).toBe('/en/#habilidades');
  window.location.hash = '';
});
