// As páginas de cada idioma, no HTML que o build gera (R-02 e R-30). O HTML é lido sem rodar
// nenhum script: o que se afirma aqui vale também sem JavaScript.
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { carregarConteudo } from '../conteudo/ler';
import { gerarPaginas } from '../gerar';
import { TEXTOS } from './textos';

const ARQUIVOS = {
  ilhas: '/assets/ilhas-abc.js',
  idioma: '/assets/idioma-abc.js',
  estilos: '/assets/estilos-abc.css',
};
const PREVIA = { ambiente: 'previa', siteUrl: 'https://previa.test', token: null } as const;
const FIXTURES = 'tests/fixtures/conteudo';

async function abrir(arquivo: string): Promise<Document> {
  const html = (await gerarPaginas(PREVIA, ARQUIVOS, FIXTURES)).get(arquivo);
  if (html === undefined) throw new Error(`O gerador não fez o ${arquivo}.`);
  return lerHtml(html);
}

// O texto que quem visita vê ou ouve: o texto fora de script e style, o título e os
// atributos aria-label, alt e title (o critério do R-02).
function textosDaPagina(pagina: Document): string[] {
  const textos = [pagina.title];
  const caminhante = pagina.createTreeWalker(pagina.body, 4 /* NodeFilter.SHOW_TEXT */);
  for (let no = caminhante.nextNode(); no; no = caminhante.nextNode())
    if (!no.parentElement?.closest('script, style')) textos.push(no.textContent ?? '');
  for (const elemento of pagina.querySelectorAll('[aria-label], [alt], [title]'))
    for (const atributo of ['aria-label', 'alt', 'title'])
      textos.push(elemento.getAttribute(atributo) ?? '');
  return textos.filter((texto) => texto.trim() !== '');
}

/** Os textos de `proibidos` que aparecem na página. */
function achados(pagina: Document, proibidos: readonly string[]): string[] {
  const textos = textosDaPagina(pagina);
  return proibidos.filter((proibido) => textos.some((texto) => texto.includes(proibido)));
}

type Par = readonly [pt: string, en: string];

// Os pares pt e en de um objeto com o mesmo formato nos dois idiomas, como os textos de
// interface. O lang é código, e não texto.
function paresDoDicionario(pt: unknown, en: unknown): Par[] {
  if (typeof pt === 'string' && typeof en === 'string') return [[pt, en]];
  if (typeof pt !== 'object' || pt === null || typeof en !== 'object' || en === null) return [];
  return Object.entries(pt)
    .filter(([chave]) => chave !== 'lang')
    .flatMap(([chave, valor]) => paresDoDicionario(valor, (en as Record<string, unknown>)[chave]));
}

// Os pares { pt, en } do conteúdo, onde estiverem.
function paresDoConteudo(valor: unknown): Par[] {
  if (typeof valor !== 'object' || valor === null) return [];
  const { pt, en } = valor as { pt?: unknown; en?: unknown };
  if (typeof pt === 'string' && typeof en === 'string') return [[pt, en]];
  return Object.values(valor).flatMap(paresDoConteudo);
}

// Os campos iguais nos dois idiomas, como "Back-end", são os não traduzíveis.
async function pares(): Promise<Par[]> {
  const conteudo = await carregarConteudo(process.cwd(), FIXTURES, 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return [...paresDoDicionario(TEXTOS.pt, TEXTOS.en), ...paresDoConteudo(conteudo.valor)].filter(
    ([pt, en]) => pt !== en,
  );
}

describe('cada idioma só com o próprio texto (R-02)', () => {
  it('controle: há textos que mudam de um idioma para o outro, do dicionário e do conteúdo', async () => {
    const lista = await pares();

    expect(lista).toContainEqual(['Esta página não existe.', 'This page does not exist.']);
    expect(lista).toContainEqual(['sistemas financeiros', 'financial systems']);
    expect(lista).not.toContainEqual(['Back-end', 'Back-end']);
  });

  it.each(['en/index.html', 'en/404.html'])('%s não tem texto em português', async (arquivo) => {
    const portugues = (await pares()).map(([pt]) => pt);

    expect(achados(await abrir(arquivo), portugues)).toEqual([]);
  });

  it.each(['pt/index.html', '404.html'])('%s não tem texto em inglês', async (arquivo) => {
    const ingles = (await pares()).map(([, en]) => en);

    expect(achados(await abrir(arquivo), ingles)).toEqual([]);
  });

  it.each([
    ['no texto', 'p', {}, 'Projetos'],
    ['num aria-label', 'span', { 'aria-label': 'Sobre mim' }, ''],
    ['num alt', 'img', { alt: 'Voltar ao início', src: '/a.png' }, ''],
    ['num title', 'abbr', { title: 'Contato' }, 'C'],
  ])('controle: acusa o português posto de propósito %s', async (_onde, tag, atributos, texto) => {
    const pagina = await abrir('en/index.html');
    const elemento = pagina.createElement(tag);
    for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
    elemento.textContent = texto;
    pagina.body.append(elemento);
    const portugues = (await pares()).map(([pt]) => pt);

    expect(achados(pagina, portugues)).toHaveLength(1);
  });

  it('controle: não conta o texto de um script', async () => {
    const pagina = await abrir('en/index.html');
    const script = pagina.createElement('script');
    script.type = 'application/json';
    script.textContent = '"Projetos"';
    pagina.body.append(script);

    expect(achados(pagina, ['Projetos'])).toEqual([]);
  });
});

describe('início de cada idioma (R-02)', () => {
  it.each([
    ['pt/index.html', 'pt-BR'],
    ['en/index.html', 'en'],
  ])('%s marca o idioma %s', async (arquivo, lang) => {
    expect((await abrir(arquivo)).documentElement.lang).toBe(lang);
  });

  it('as âncoras das seções são as mesmas nos dois idiomas, na mesma ordem', async () => {
    const ancoras = async (arquivo: string) =>
      [...(await abrir(arquivo)).querySelectorAll('section[id]')].map((secao) => secao.id);

    expect(await ancoras('pt/index.html')).toEqual([
      'projetos',
      'habilidades',
      'experiencia',
      'sobre-mim',
      'contato',
    ]);
    expect(await ancoras('en/index.html')).toEqual(await ancoras('pt/index.html'));
  });

  it('cada seção tem o título do idioma da página', async () => {
    const pagina = await abrir('en/index.html');

    expect(pagina.querySelector('#projetos h2')?.textContent).toBe('Projects');
  });

  it('o topo traz o nome no h1, com a âncora #topo, e o conteúdo do idioma', async () => {
    const pagina = await abrir('en/index.html');

    expect(pagina.querySelector('h1#topo')?.textContent).toBe('Pessoa Fictícia');
    expect(pagina.body.textContent).toContain('financial systems');
  });

  it.each([
    ['pt/index.html', '/en/', 'en', 'English'],
    ['en/index.html', '/pt/', 'pt-BR', 'Português'],
  ])(
    '%s leva ao outro idioma no cabeçalho e no rodapé, sem precisar de JavaScript',
    async (arquivo, destino, lang, nome) => {
      const pagina = await abrir(arquivo);
      const links = [...pagina.querySelectorAll('header a[hreflang], footer a[hreflang]')].map(
        (link) => ({
          lugar: link.closest('header, footer')?.tagName,
          href: link.getAttribute('href'),
          lang: link.getAttribute('lang'),
          hreflang: link.getAttribute('hreflang'),
          texto: link.textContent,
          trocar: link.hasAttribute('data-trocar-idioma'),
        }),
      );
      const esperado = { href: destino, lang, hreflang: lang, texto: nome, trocar: true };

      expect(links).toEqual([
        { lugar: 'HEADER', ...esperado },
        { lugar: 'FOOTER', ...esperado },
      ]);
    },
  );

  it.each(['pt/index.html', 'en/index.html'])('%s entra nos buscadores', async (arquivo) => {
    expect((await abrir(arquivo)).querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe('raiz (R-02)', () => {
  it('sem JavaScript, mostra os links dos dois idiomas, cada um no próprio idioma', async () => {
    const pagina = await abrir('index.html');
    const links = [...pagina.querySelectorAll('[data-escolher-idioma] a')].map((link) => ({
      href: link.getAttribute('href'),
      lang: link.getAttribute('lang'),
      texto: link.textContent,
    }));

    expect(links).toEqual([
      { href: '/pt/', lang: 'pt-BR', texto: 'Português' },
      { href: '/en/', lang: 'en', texto: 'English' },
    ]);
  });

  it('fica em português, o idioma de reserva', async () => {
    expect((await abrir('index.html')).documentElement.lang).toBe('pt-BR');
  });
});

describe('scripts de cada página', () => {
  it.each(['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'])(
    '%s carrega o script das ilhas e o do idioma, e nenhum outro',
    async (arquivo) => {
      const scripts = [...(await abrir(arquivo)).querySelectorAll('script[src]')].map((script) =>
        script.getAttribute('src'),
      );

      expect(scripts).toEqual(['/assets/ilhas-abc.js', '/assets/idioma-abc.js']);
    },
  );
});

describe('página não encontrada (R-30)', () => {
  it.each([
    ['404.html', 'pt-BR', 'Esta página não existe.'],
    ['en/404.html', 'en', 'This page does not exist.'],
  ])('%s fica no idioma %s, com a mensagem curta no h1', async (arquivo, lang, mensagem) => {
    const pagina = await abrir(arquivo);

    expect(pagina.documentElement.lang).toBe(lang);
    expect(pagina.querySelector('h1')?.textContent).toBe(mensagem);
  });

  it.each([
    ['404.html', 'Voltar ao início', '/pt/', 'Ver os projetos', '/pt/#projetos'],
    ['en/404.html', 'Back to home', '/en/', 'See the projects', '/en/#projetos'],
  ])('%s leva ao início do idioma dela', async (arquivo, voltar, inicio, projetos, ancora) => {
    const links = [...(await abrir(arquivo)).querySelectorAll('main a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
    ]);

    expect(links).toEqual([
      [voltar, inicio],
      [projetos, ancora],
    ]);
  });

  it.each([
    ['404.html', '/en/', 'English'],
    ['en/404.html', '/pt/', 'Português'],
  ])('%s tem o link para a outra língua', async (arquivo, destino, nome) => {
    const link = (await abrir(arquivo)).querySelector('header a[hreflang]');

    expect([link?.getAttribute('href'), link?.textContent]).toEqual([destino, nome]);
  });

  it.each(['404.html', 'en/404.html'])('%s não entra nos buscadores', async (arquivo) => {
    const robots = (await abrir(arquivo)).querySelector('meta[name="robots"]');

    expect(robots?.getAttribute('content')).toBe('noindex');
  });
});
