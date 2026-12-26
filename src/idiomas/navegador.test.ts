// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { iniciar, type Janela } from './navegador';

interface JanelaDeTeste extends Janela {
  /** Para onde a raiz mandou o navegador. */
  readonly destinos: string[];
  /** Muda a âncora e avisa, como o navegador. */
  trocarAncora: (nova: string) => void;
  /** Avisa que a página rolou. */
  rolar: () => void;
}

function janela(linguas: readonly string[], hash = ''): JanelaDeTeste {
  const destinos: string[] = [];
  const ouvintes: Array<[tipo: string, ouvinte: () => void]> = [];
  const avisar = (qual: string) => {
    for (const [tipo, ouvinte] of ouvintes) if (tipo === qual) ouvinte();
  };
  const location = {
    hash,
    get href() {
      return `https://portfolio.test/pt/${location.hash}`;
    },
    replace: (destino: string) => {
      destinos.push(destino);
    },
  };
  const history = {
    state: { de: 'antes' },
    replaceState: (estado: { de: string }, _titulo: string, endereco: string) => {
      history.state = estado;
      location.hash = new URL(endereco).hash;
    },
  };
  return {
    destinos,
    navigator: { languages: linguas },
    location,
    history,
    innerHeight: 800,
    addEventListener: (tipo, ouvinte) => {
      ouvintes.push([tipo, ouvinte]);
    },
    trocarAncora: (nova) => {
      location.hash = nova;
      avisar('hashchange');
    },
    rolar: () => avisar('scroll'),
    requestAnimationFrame: (aoDesenhar) => window.requestAnimationFrame(aoDesenhar),
    cancelAnimationFrame: (pedido) => window.cancelAnimationFrame(pedido),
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

// O jsdom não desenha nem rola: aqui a página é uma lista de alturas. Com o navegador de verdade, a roda
// e o menu, está em tests/tela/idiomas.spec.ts.
describe('depois de a página rolar (#247 e #239)', () => {
  let rolagem = 0;
  let link: HTMLAnchorElement;

  // Cada parte tem o alto num ponto da página, e o título 60 px abaixo dele, com 40 px de altura.
  function parte(main: HTMLElement, id: string, alto: number): void {
    const caixa = (topo: number, altura: number) => () =>
      ({ top: topo - rolagem, bottom: topo + altura - rolagem }) as DOMRect;
    const lugar = document.createElement('section');
    const titulo = document.createElement('h2');
    titulo.id = id;
    lugar.getBoundingClientRect = caixa(alto, 1000);
    titulo.getBoundingClientRect = caixa(alto + 60, 40);
    lugar.append(titulo);
    main.append(lugar);
  }

  function abrir(ancora = ''): JanelaDeTeste {
    const main = document.createElement('main');
    parte(main, 'topo', 0);
    parte(main, 'projetos', 480);
    parte(main, 'contato', 3000);
    link = document.createElement('a');
    link.href = '/en/';
    link.dataset.trocarIdioma = '';
    document.body.append(main, link);
    const j = janela(['pt-BR'], ancora);
    iniciar(document, j);
    return j;
  }

  function rolarAte(j: JanelaDeTeste, onde: number): void {
    rolagem = onde;
    j.rolar();
    vi.advanceTimersByTime(1000);
  }

  // Um passo por quadro, como a rolagem suave do navegador.
  function rolarSemParar(j: JanelaDeTeste, ate: number): void {
    for (; rolagem < ate; rolagem += 50) {
      j.rolar();
      vi.advanceTimersByTime(16);
    }
  }

  beforeEach(() => {
    rolagem = 0;
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('sem âncora, o link leva à última seção que passou do meio da tela', () => {
    const j = abrir();

    rolarAte(j, 2700);

    expect(link.getAttribute('href')).toBe('/en/#contato');
  });

  it('sem âncora, a seção que ainda não chegou ao meio da tela não conta', () => {
    const j = abrir();

    rolarAte(j, 2500);

    expect(link.getAttribute('href')).toBe('/en/#projetos');
  });

  it('com o nome do topo na tela, o link leva ao início', () => {
    const j = abrir();
    rolarAte(j, 2700);

    // A seção seguinte já passou do meio: a tela é alta, e o nome ainda aparece.
    rolarAte(j, 80);
    expect(link.getAttribute('href')).toBe('/en/');
    rolarAte(j, 700);
    expect(link.getAttribute('href')).toBe('/en/#projetos');
  });

  it('na seção do endereço, a âncora fica', () => {
    const j = abrir();
    j.trocarAncora('#contato');

    rolarAte(j, 3028);

    expect(j.location.hash).toBe('#contato');
    expect(link.getAttribute('href')).toBe('/en/#contato');
  });

  it('longe da seção do endereço, a âncora sai dele e do link', () => {
    const j = abrir();
    j.trocarAncora('#contato');
    rolarAte(j, 3028);

    rolarAte(j, 0);

    expect(j.location.hash).toBe('');
    expect(link.getAttribute('href')).toBe('/en/');
  });

  it('com a página ainda andando, a âncora fica', () => {
    const j = abrir();
    j.trocarAncora('#contato');

    rolarSemParar(j, 2000);

    expect(j.location.hash).toBe('#contato');
    expect(link.getAttribute('href')).toBe('/en/#contato');
  });

  it('quem para antes de chegar à seção tira a âncora', () => {
    const j = abrir('#contato');

    rolarAte(j, 0);

    expect(j.location.hash).toBe('');
    expect(link.getAttribute('href')).toBe('/en/');
  });

  it('quem segue rolando e só para no meio da seção tira a âncora do endereço', () => {
    const j = abrir('#projetos');

    rolarAte(j, 1200);

    expect(j.location.hash).toBe('');
    expect(link.getAttribute('href')).toBe('/en/#projetos');
  });

  it('o clique antes de a página parar leva ao que se vê', () => {
    const j = abrir();
    rolarAte(j, 2700);
    rolagem = 0;
    j.rolar();

    link.addEventListener('click', (evento) => evento.preventDefault());
    link.click();

    expect(link.getAttribute('href')).toBe('/en/');
  });

  it('a página que muda um pouco de altura não tira a âncora', () => {
    const j = abrir('#contato');
    rolarAte(j, 3028);

    rolarAte(j, 3028 - 32);

    expect(j.location.hash).toBe('#contato');
  });

  it('longe de onde chegou, mas ainda na seção, a âncora sai só do endereço', () => {
    const j = abrir('#projetos');
    rolarAte(j, 508);

    rolarAte(j, 908);

    expect(j.location.hash).toBe('');
    expect(link.getAttribute('href')).toBe('/en/#projetos');
  });

  it('a página que abre já na seção, sem rolar, conta como chegada', () => {
    rolagem = 508;
    const j = abrir('#projetos');
    vi.advanceTimersByTime(1000);

    rolarAte(j, 908);

    expect(j.location.hash).toBe('');
  });

  it('a segunda seção escolhida tem o próprio lugar de chegada', () => {
    const j = abrir('#projetos');
    rolarAte(j, 508);
    j.trocarAncora('#contato');

    rolarAte(j, 2900);

    expect(j.location.hash).toBe('#contato');
  });

  // O fim da página para antes: a seção aparece embaixo, e outra ainda ocupa o meio.
  it('a seção que o fim da página deixa abaixo do meio também chegou', () => {
    const j = abrir('#contato');

    rolarAte(j, 2400);

    expect(j.location.hash).toBe('#contato');
  });

  it('tirar a âncora guarda o estado que o histórico tinha', () => {
    const j = abrir('#contato');

    rolarAte(j, 0);

    expect(j.history.state).toEqual({ de: 'antes' });
  });

  it('a âncora de uma seção que a página não tem fica no endereço', () => {
    const j = abrir('#experiencia');

    rolarAte(j, 1500);

    expect(j.location.hash).toBe('#experiencia');
  });

  it('a âncora que não é de seção fica no endereço', () => {
    const j = abrir('#menu-lista');

    rolarAte(j, 1500);

    expect(j.location.hash).toBe('#menu-lista');
    expect(link.getAttribute('href')).toBe('/en/#projetos');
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
