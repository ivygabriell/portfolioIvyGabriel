// As páginas de cada idioma, no HTML que o build gera (R-02 e R-30). O HTML é lido sem rodar
// nenhum script: o que se afirma aqui vale também sem JavaScript.
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { carregarConteudo } from '../conteudo/ler';
import { gerarPaginas } from '../gerar';
import { FREELANCE, MENU, NOME_DO_IDIOMA, SIGLA, TEXTOS } from './textos';
import type { Idioma } from './tipos';

const ARQUIVOS = {
  ilhas: '/assets/ilhas-abc.js',
  idioma: '/assets/idioma-abc.js',
  estilos: '/assets/estilos-abc.css',
};
const PREVIA = { ambiente: 'previa', siteUrl: 'https://previa.test', token: null } as const;
const FIXTURES = 'tests/fixtures/conteudo';

// Tudo o que recebe o foco, como em tests/tela/estrutura.spec.ts.
const QUEM_RECEBE_O_FOCO = 'a, button, input, select, textarea, summary, [tabindex]';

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

// Os campos iguais nos dois idiomas, como "Frameworks", são os não traduzíveis.
async function pares(): Promise<Par[]> {
  const conteudo = await carregarConteudo(process.cwd(), FIXTURES, 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  return [...paresDoDicionario(TEXTOS.pt, TEXTOS.en), ...paresDoConteudo(conteudo.valor)].filter(
    ([pt, en]) => pt !== en,
  );
}

// O dicionário não tem texto que não se traduz: um texto igual nos dois idiomas é um texto
// que ficou sem tradução, e o filtro de pares() o deixaria passar.
function semTraducao(pt: unknown, en: unknown): Par[] {
  return paresDoDicionario(pt, en).filter(([textoPt, textoEn]) => textoPt === textoEn);
}

describe('cada idioma só com o próprio texto (R-02)', () => {
  it('todo texto do dicionário muda de um idioma para o outro', () => {
    expect(semTraducao(TEXTOS.pt, TEXTOS.en)).toEqual([]);
  });

  it('controle: acusa um texto do dicionário que ficou sem tradução', () => {
    const en = { ...TEXTOS.en, idioma: { rotulo: 'Idioma' } };

    expect(semTraducao(TEXTOS.pt, en)).toEqual([['Idioma', 'Idioma']]);
  });

  // A palavra é a mesma nos dois, e por isso fica fora do dicionário, que o teste acima confere.
  it('o botão do menu é "Menu" nos dois idiomas', () => {
    expect(MENU).toBe('Menu');
  });

  it('o vínculo freelance é "Freelance" nos dois idiomas', () => {
    expect(FREELANCE).toBe('Freelance');
  });

  it('controle: há textos que mudam de um idioma para o outro, do dicionário e do conteúdo', async () => {
    const lista = await pares();

    expect(lista).toContainEqual(['Esta página não existe.', 'This page does not exist.']);
    expect(lista).toContainEqual(['sistemas financeiros', 'financial systems']);
    expect(lista).not.toContainEqual(['Frameworks', 'Frameworks']);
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

// O que pode aparecer num idioma: os textos de interface e os do conteúdo nesse idioma, os
// campos do conteúdo que não se traduzem (como o nome), a sigla e o nome do próprio idioma, os
// nomes dos dois serviços do contato, o "404", os nomes curtos de tecnologia e o código 201 nas
// peças do sistema, que não se traduzem, e, no idioma da página, a contagem de itens das
// habilidades, a frase da abertura dos projetos, o fim do nome dos links deles e os períodos da
// experiência. No sobre mim, a colocação do prêmio, as horas somadas do emissor, os dois-pontos
// depois da duração e a régua do cartão.
function textosDoConteudo(valor: unknown, idioma: Idioma): string[] {
  if (typeof valor === 'string') return [valor];
  if (typeof valor !== 'object' || valor === null) return [];
  const par = valor as { pt?: unknown; en?: unknown };
  if (typeof par.pt === 'string' && typeof par.en === 'string') return [par[idioma] as string];
  return Object.values(valor).flatMap((filho) => textosDoConteudo(filho, idioma));
}

// Os meses das fixtures por extenso, e o que os liga.
const PERIODOS: Readonly<Record<Idioma, readonly string[]>> = {
  pt: ['janeiro de 2024', '– atual', 'fevereiro de 2021', 'a', 'dezembro de 2023'],
  en: ['January 2024', 'to present', 'February 2021', 'to', 'December 2023'],
};

async function permitidos(idioma: Idioma): Promise<Set<string>> {
  const conteudo = await carregarConteudo(process.cwd(), FIXTURES, 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  // O lang é código, e não texto.
  const interfaceSemLang = { ...TEXTOS[idioma], lang: undefined };
  const { sobre } = TEXTOS[idioma];
  const { premio } = conteudo.valor.site.sobreMim;
  return new Set([
    ...textosDoConteudo(interfaceSemLang, idioma),
    ...textosDoConteudo(conteudo.valor, idioma),
    NOME_DO_IDIOMA[idioma],
    SIGLA[idioma],
    'LinkedIn',
    'GitHub',
    '404',
    ...conteudo.valor.habilidades.map((_, i) => TEXTOS[idioma].habilidades.contagem(i + 1)),
    ...conteudo.valor.projetos.flatMap(({ titulo }, i) => [
      TEXTOS[idioma].projetos.doProjeto(titulo[idioma]),
      TEXTOS[idioma].projetos.abertura(i + 1),
    ]),
    ...PERIODOS[idioma],
    FREELANCE,
    // O teste separa as partes no " · ".
    ...sobre.cracha.split(' · '),
    ...(premio
      ? [
          sobre.ordinal(premio.colocacao),
          `${sobre.ordinal(premio.colocacao)} ${sobre.lugar} ${premio.evento[idioma]}`,
        ]
      : []),
    sobre.horas(conteudo.valor.certificacoes.reduce((soma, { horas = 0 }) => soma + horas, 0)),
    ':',
    '0123456789',
    'CI',
    'Docker',
    'JWT',
    'HTTP',
    'Logs',
    '201',
    'Spring',
  ]);
}

const IDIOMA_DO_LANG: Readonly<Record<string, Idioma>> = {
  [TEXTOS.pt.lang]: 'pt',
  [TEXTOS.en.lang]: 'en',
};

// Os textos da página fora da lista do idioma de onde estão: o do lang mais próximo, como o
// link "English" com lang="en" numa página em português. O " · " só separa partes.
async function foraDaLista(pagina: Document): Promise<string[]> {
  const listas = { pt: await permitidos('pt'), en: await permitidos('en') };
  const fora = (texto: string, elemento: Element) => {
    const lang = elemento.closest('[lang]')?.getAttribute('lang') ?? '';
    const idioma = IDIOMA_DO_LANG[lang];
    const partes = texto.split(' · ').map((parte) => parte.trim());
    return !idioma || partes.some((parte) => parte !== '' && !listas[idioma].has(parte));
  };
  const achados = fora(pagina.title, pagina.documentElement) ? [pagina.title] : [];
  // O h1 conta inteiro: o nome do topo tem uma letra por caixa, para o movimento.
  for (const titulo of pagina.querySelectorAll('h1')) {
    const texto = titulo.textContent ?? '';
    if (texto.trim() !== '' && fora(texto, titulo)) achados.push(texto);
  }
  const caminhante = pagina.createTreeWalker(pagina.body, 4 /* NodeFilter.SHOW_TEXT */);
  for (let no = caminhante.nextNode(); no; no = caminhante.nextNode()) {
    const pai = no.parentElement;
    const texto = no.textContent ?? '';
    if (pai && !pai.closest('script, style, h1') && texto.trim() !== '' && fora(texto, pai))
      achados.push(texto);
  }
  for (const elemento of pagina.querySelectorAll('[aria-label], [alt], [title]'))
    for (const atributo of ['aria-label', 'alt', 'title']) {
      const texto = elemento.getAttribute(atributo);
      if (texto !== null && texto.trim() !== '' && fora(texto, elemento)) achados.push(texto);
    }
  return achados;
}

describe('cada idioma só com o texto da lista dele (R-02)', () => {
  it.each(['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'])(
    '%s só tem textos do idioma de cada trecho',
    async (arquivo) => {
      expect(await foraDaLista(await abrir(arquivo))).toEqual([]);
    },
  );

  it.each([
    [
      'uma frase em português escrita no componente',
      'p',
      {},
      'Role para ver mais',
      'Role para ver mais',
    ],
    ['um aria-label sem tradução', 'span', { 'aria-label': 'Fechar' }, '', 'Fechar'],
    ['o nome do outro idioma sem o lang dele', 'p', {}, 'Português', 'Português'],
    ['um texto num lang que o site não tem', 'p', { lang: 'es' }, 'Projects', 'Projects'],
  ])('controle: acusa %s', async (_caso, tag, atributos, texto, acusado) => {
    const pagina = await abrir('en/index.html');
    const antes = await foraDaLista(pagina);
    const elemento = pagina.createElement(tag);
    for (const [nome, valor] of Object.entries(atributos)) elemento.setAttribute(nome, valor);
    elemento.textContent = texto;
    pagina.body.append(elemento);

    expect(antes).toEqual([]);
    expect(await foraDaLista(pagina)).toEqual([acusado]);
  });

  it('controle: acusa o h1 fora da lista, com as letras separadas', async () => {
    const pagina = await abrir('en/index.html');
    const titulo = pagina.querySelector('h1');
    for (const letra of 'Olá') titulo?.append(pagina.createElement('span'), letra);

    expect(await foraDaLista(pagina)).toEqual(['Pessoa FictíciaOlá']);
  });

  it('controle: acusa uma parte do título fora da lista', async () => {
    const pagina = await abrir('en/index.html');
    pagina.title = 'Página inicial · Pessoa Fictícia';

    expect(await foraDaLista(pagina)).toEqual(['Página inicial · Pessoa Fictícia']);
  });

  it('controle: aceita o texto de outro idioma com o lang dele', async () => {
    const pagina = await abrir('en/index.html');
    const trecho = pagina.createElement('p');
    trecho.setAttribute('lang', 'pt-BR');
    trecho.textContent = 'Projetos';
    pagina.body.append(trecho);

    expect(await foraDaLista(pagina)).toEqual([]);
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
      [...(await abrir(arquivo)).querySelectorAll('main > section h2[id]')].map(
        (titulo) => titulo.id,
      );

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

    expect(pagina.querySelector('h2#projetos')?.textContent).toBe('Projects');
  });

  // A âncora é o próprio h2: o navegador leva a rolagem e o foco até ele, com e sem JavaScript.
  it('o h2 de cada seção aceita o foco sem entrar na ordem do Tab', async () => {
    const titulos = [...(await abrir('pt/index.html')).querySelectorAll('main > section h2')];

    expect(titulos.map((titulo) => titulo.getAttribute('tabindex'))).toEqual(
      Array.from({ length: 5 }, () => '-1'),
    );
  });

  it('cada seção leva o nome do próprio h2, para o leitor de tela', async () => {
    const pagina = await abrir('en/index.html');
    const nomes = [...pagina.querySelectorAll('main > section')].map((secao) => {
      const titulo = pagina.getElementById(secao.getAttribute('aria-labelledby') ?? '');
      return [titulo?.id, titulo?.tagName, titulo?.textContent];
    });

    expect(nomes).toEqual([
      ['projetos', 'H2', 'Projects'],
      ['habilidades', 'H2', 'Skills'],
      ['experiencia', 'H2', 'Experience'],
      ['sobre-mim', 'H2', 'About me'],
      ['contato', 'H2', 'Contact'],
    ]);
  });

  it('o topo traz o nome no h1, com a âncora #topo, e o conteúdo do idioma', async () => {
    const pagina = await abrir('en/index.html');

    expect(pagina.querySelector('h1#topo')?.textContent).toBe('Pessoa Fictícia');
    expect(pagina.body.textContent).toContain('financial systems');
  });

  // Só o outro idioma tem o data-trocar-idioma, que faz o link levar à mesma seção.
  it.each([
    ['pt/index.html', 'pt', 'en'],
    ['en/index.html', 'en', 'pt'],
  ] as const)(
    '%s mostra PT e EN no cabeçalho e no rodapé, com o atual marcado, sem precisar de JavaScript',
    async (arquivo, atual, outro) => {
      const pagina = await abrir(arquivo);
      const links = [...pagina.querySelectorAll('header a[hreflang], footer a[hreflang]')].map(
        (link) => ({
          lugar: link.closest('header, footer')?.tagName,
          href: link.getAttribute('href'),
          lang: link.getAttribute('lang'),
          hreflang: link.getAttribute('hreflang'),
          texto: link.textContent,
          atual: link.getAttribute('aria-current'),
          trocar: link.hasAttribute('data-trocar-idioma'),
        }),
      );
      const pt = { href: '/pt/', lang: 'pt-BR', hreflang: 'pt-BR', texto: 'PT Português' };
      const en = { href: '/en/', lang: 'en', hreflang: 'en', texto: 'EN English' };
      const estados = {
        [atual]: { atual: 'page', trocar: false },
        [outro]: { atual: null, trocar: true },
      };
      const esperado = [
        { ...pt, ...estados.pt },
        { ...en, ...estados.en },
      ];

      expect(links).toEqual([
        ...esperado.map((link) => ({ lugar: 'HEADER', ...link })),
        ...esperado.map((link) => ({ lugar: 'FOOTER', ...link })),
      ]);
    },
  );

  // O design-system.md: o "Voltar ao topo" leva o foco ao h1, que por isso aceita o foco
  // sem entrar na ordem do Tab.
  it('o h1 do topo aceita o foco sem entrar na ordem do Tab', async () => {
    const pagina = await abrir('en/index.html');

    expect(pagina.querySelector('h1#topo')?.getAttribute('tabindex')).toBe('-1');
  });

  it.each([
    ['404.html', '/pt/'],
    ['en/404.html', '/en/'],
  ])('em %s, o nome no cabeçalho leva ao início do mesmo idioma', async (arquivo, inicio) => {
    const pagina = await abrir(arquivo);
    const links = [...pagina.querySelectorAll('header a:not([hreflang])')].map((link) => ({
      href: link.getAttribute('href'),
      texto: link.textContent,
    }));

    expect(links).toEqual([{ href: inicio, texto: 'Pessoa Fictícia' }]);
  });

  it.each([
    ['pt/index.html', ['Projetos', 'Habilidades', 'Experiência', 'Sobre mim', 'Contato']],
    ['en/index.html', ['Projects', 'Skills', 'Experience', 'About me', 'Contact']],
  ])(
    'em %s, o cabeçalho leva a cada seção, sem precisar de JavaScript (R-01)',
    async (arquivo, nomes) => {
      const pagina = await abrir(arquivo);
      const links = [...pagina.querySelectorAll('header a:not([hreflang])')];

      expect(links.map((link) => link.textContent)).toEqual(nomes);
      expect(
        links.map((link) => pagina.querySelector(link.getAttribute('href') ?? '')?.textContent),
      ).toEqual(nomes);
    },
  );

  it.each([
    ['pt/index.html', 'Seções', 'Idioma'],
    ['en/index.html', 'Sections', 'Language'],
  ])('%s tem duas navegações, com nomes diferentes', async (arquivo, secoes, idioma) => {
    const navegacoes = [...(await abrir(arquivo)).querySelectorAll('nav')];

    expect(navegacoes.map((nav) => nav.getAttribute('aria-label'))).toEqual([secoes, idioma]);
  });

  // "Full Stack Developer" é inglês também em /pt/: sem o lang, o leitor de tela o lê com a
  // pronúncia do português (WCAG 3.1.2).
  it.each([
    ['pt/index.html', 'no topo e no rodapé', ['en', 'en']],
    ['index.html', 'embaixo do nome', ['en']],
  ])('em %s, o título em inglês leva lang="en" %s', async (arquivo, _onde, esperados) => {
    const pagina = await abrir(arquivo);
    const caminhante = pagina.createTreeWalker(pagina.body, 4 /* NodeFilter.SHOW_TEXT */);
    const langs = [];
    for (let no = caminhante.nextNode(); no; no = caminhante.nextNode())
      if (no.textContent === 'Full Stack Developer')
        langs.push(no.parentElement?.closest('[lang]')?.getAttribute('lang'));

    expect(langs).toEqual(esperados);
  });

  it.each(['pt/index.html', 'en/index.html'])('%s entra nos buscadores', async (arquivo) => {
    expect((await abrir(arquivo)).querySelector('meta[name="robots"]')).toBeNull();
  });
});

describe('rodapé (R-06)', () => {
  it.each([
    ['pt/index.html', 'Full Stack Developer · foco em sistemas financeiros'],
    ['en/index.html', 'Full Stack Developer · focused on financial systems'],
  ])('%s diz de quem é o site: o nome, o título e o foco', async (arquivo, titulo) => {
    const textos = [...(await abrir(arquivo)).querySelectorAll('footer p')].map(
      (paragrafo) => paragrafo.textContent,
    );

    expect(textos.slice(0, 2)).toEqual(['Pessoa Fictícia', titulo]);
  });

  it.each([
    ['pt/index.html', 'E-mail', 'Voltar ao topo'],
    ['en/index.html', 'Email', 'Back to top'],
  ])('%s tem o contato rápido e a volta ao topo', async (arquivo, email, voltar) => {
    const links = [...(await abrir(arquivo)).querySelectorAll('footer a:not([hreflang])')].map(
      (link) => [link.textContent, link.getAttribute('href')],
    );

    expect(links).toEqual([
      [email, 'mailto:contato@exemplo.test'],
      ['LinkedIn', 'https://exemplo.test/linkedin'],
      ['GitHub', 'https://exemplo.test/github'],
      [voltar, '#topo'],
    ]);
  });
});

// A estação do rodapé (design-system.md, 5A) parada, como sai do build e fica sem JavaScript.
describe('estação do rodapé (5A)', () => {
  it('todos os desenhos do rodapé ficam num bloco só, fora do leitor de tela', async () => {
    const blocos = [...(await abrir('pt/index.html')).querySelectorAll('footer svg')].map(
      (desenho) => desenho.closest('[aria-hidden="true"]'),
    );

    // O para-choque, os quatro bots e a vagoneta.
    expect(blocos).toHaveLength(6);
    expect(new Set(blocos).size).toBe(1);
    expect(blocos[0]).not.toBeNull();
  });

  it('nada na estação recebe o foco', async () => {
    const estacao = (await abrir('pt/index.html')).querySelector('footer [aria-hidden="true"]');

    expect(estacao?.querySelectorAll(QUEM_RECEBE_O_FOCO)).toHaveLength(0);
  });

  // O clique viria de uma ilha do React: no HTML gerado, o onClick não aparece.
  it('a estação não fica numa ilha, e por isso nada nela se clica', async () => {
    const estacao = (await abrir('pt/index.html')).querySelector('footer [aria-hidden="true"]');

    expect(estacao).not.toBeNull();
    expect(estacao?.closest('[data-ilha]')).toBeNull();
    expect(estacao?.querySelectorAll('[data-ilha]')).toHaveLength(0);
  });

  it.each([
    ['pt/index.html', 'Até logo!'],
    ['en/index.html', 'See you!'],
  ])('%s diz a despedida dos bots em texto, no idioma da página', async (arquivo, despedida) => {
    const estacao = (await abrir(arquivo)).querySelector('footer [aria-hidden="true"]');

    expect(estacao?.textContent).toBe(despedida);
  });

  it('os quatro bots esperam na ordem do desenho, com o Lead por último', async () => {
    const bots = [...(await abrir('pt/index.html')).querySelectorAll('footer [data-bot]')].map(
      (bot) => bot.getAttribute('data-bot'),
    );

    expect(bots).toEqual(['revisao', 'builder', 'designer', 'lead']);
  });

  it('o trilho do início é enfeite e fica vazio', async () => {
    const trilho = (await abrir('pt/index.html')).querySelector('main [data-trilho]');

    expect(trilho?.getAttribute('aria-hidden')).toBe('true');
    expect(trilho?.childNodes).toHaveLength(0);
  });
});

describe('raiz (R-02)', () => {
  it('sem JavaScript, mostra os links dos dois idiomas, cada um no próprio idioma', async () => {
    const pagina = await abrir('index.html');
    const links = [...pagina.querySelectorAll('[data-escolher-idioma] a')].map((link) => ({
      href: link.getAttribute('href'),
      lang: link.getAttribute('lang'),
      hreflang: link.getAttribute('hreflang'),
      texto: link.textContent,
    }));

    expect(links).toEqual([
      { href: '/pt/', lang: 'pt-BR', hreflang: 'pt-BR', texto: 'Português' },
      { href: '/en/', lang: 'en', hreflang: 'en', texto: 'English' },
    ]);
  });

  it('fica em português, o idioma de reserva', async () => {
    expect((await abrir('index.html')).documentElement.lang).toBe('pt-BR');
  });
});

describe('scripts de cada página', () => {
  // Só o início tem ilhas, o menu e o copiar e-mail. As outras não pedem o React à toa.
  it.each([
    ['index.html', ['/assets/idioma-abc.js'], 0],
    ['pt/index.html', ['/assets/ilhas-abc.js', '/assets/idioma-abc.js'], 2],
    ['en/index.html', ['/assets/ilhas-abc.js', '/assets/idioma-abc.js'], 2],
    ['404.html', ['/assets/idioma-abc.js'], 0],
    ['en/404.html', ['/assets/idioma-abc.js'], 0],
  ])('%s carrega %j, e nenhum outro, com %i ilha(s)', async (arquivo, esperados, ilhas) => {
    const pagina = await abrir(arquivo);
    const scripts = [...pagina.querySelectorAll('script[src]')].map((script) =>
      script.getAttribute('src'),
    );

    expect(scripts).toEqual(esperados);
    expect(pagina.querySelectorAll('[data-ilha]')).toHaveLength(ilhas);
  });
});

describe('página não encontrada (R-30)', () => {
  it.each([
    [
      '404.html',
      'pt-BR',
      'Esta página não existe.',
      'O endereço pode ter mudado. O resto do site está no ar.',
    ],
    [
      'en/404.html',
      'en',
      'This page does not exist.',
      'The address may have changed. The rest of the site is up.',
    ],
  ])('%s fica no idioma %s, com a mensagem curta', async (arquivo, lang, mensagem, explicacao) => {
    const pagina = await abrir(arquivo);

    expect(pagina.documentElement.lang).toBe(lang);
    expect(pagina.querySelector('h1')?.textContent).toBe(mensagem);
    expect(pagina.querySelector('h1 + p')?.textContent).toBe(explicacao);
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
    ['404.html', '/en/', 'EN English'],
    ['en/404.html', '/pt/', 'PT Português'],
  ])('%s tem só o link para a outra língua', async (arquivo, destino, nome) => {
    const links = [...(await abrir(arquivo)).querySelectorAll('a[hreflang]')].map((link) => [
      link.getAttribute('href'),
      link.textContent,
    ]);

    expect(links).toEqual([[destino, nome]]);
  });

  it.each(['404.html', 'en/404.html'])('%s não entra nos buscadores', async (arquivo) => {
    const robots = (await abrir(arquivo)).querySelector('meta[name="robots"]');

    expect(robots?.getAttribute('content')).toBe('noindex');
  });

  // A peça Tela desligada, com o selo ✕ 404 e o cabo solto (design-system.md, "Estados").
  it.each(['404.html', 'en/404.html'])(
    '%s tem a peça Tela desligada, fora do leitor de tela',
    async (arquivo) => {
      const desenhos = [...(await abrir(arquivo)).querySelectorAll('main svg')];

      expect(desenhos).toHaveLength(1);
      expect(desenhos[0]?.closest('[aria-hidden="true"]')).not.toBeNull();
    },
  );

  it.each(['404.html', 'en/404.html'])(
    'na peça de %s, nada recebe o foco, e a página não tem ilha',
    async (arquivo) => {
      const pagina = await abrir(arquivo);
      const peca = pagina.querySelector('main svg')?.closest('[aria-hidden]');

      expect(peca?.querySelectorAll(QUEM_RECEBE_O_FOCO)).toHaveLength(0);
      expect(pagina.querySelectorAll('[data-ilha]')).toHaveLength(0);
    },
  );
});
