// A prévia do link e os buscadores (R-07), no HTML que o build gera, lido sem rodar nenhum
// script: o que se afirma aqui vale também para quem só lê o HTML, como o robô do LinkedIn.
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { gerarPaginas } from '../gerar';
import type { ImagensDaPrevia } from './imagem';

const ARQUIVOS = {
  ilhas: '/assets/ilhas-abc.js',
  idioma: '/assets/idioma-abc.js',
  estilos: '/assets/estilos-abc.css',
};
const PT = { endereco: '/midia/previa-pt.png', largura: 1200, altura: 630, textos: '' };
const EN = { endereco: '/midia/previa-en.png', largura: 1200, altura: 630, textos: '' };
const SITE = { ambiente: 'previa', siteUrl: 'https://portfolio.test', token: null } as const;
const FIXTURES = 'tests/fixtures/conteudo';

async function gerar(arquivo: string, imagens: ImagensDaPrevia = { pt: PT, en: EN }) {
  const html = (await gerarPaginas(SITE, { ...ARQUIVOS, imagens }, FIXTURES)).get(arquivo);
  if (html === undefined) throw new Error(`O gerador não fez o ${arquivo}.`);
  return html;
}

async function abrir(arquivo: string, imagens?: ImagensDaPrevia) {
  return lerHtml(await gerar(arquivo, imagens));
}

/** O content de cada <meta> com esse nome, em name ou em property. */
function metas(pagina: Document, nome: string): (string | null)[] {
  return [...pagina.head.querySelectorAll(`meta[name="${nome}"], meta[property="${nome}"]`)].map(
    (meta) => meta.getAttribute('content'),
  );
}

/** Os <link> de um rel: o hreflang, quando há, e o endereço. */
function links(pagina: Document, rel: string): (string | null)[][] {
  return [...pagina.head.querySelectorAll(`link[rel="${rel}"]`)].map((link) => [
    link.getAttribute('hreflang'),
    link.getAttribute('href'),
  ]);
}

function dados(pagina: Document): unknown {
  const blocos = pagina.querySelectorAll('script[type="application/ld+json"]');
  expect(blocos).toHaveLength(1);
  return JSON.parse(blocos[0]?.textContent ?? '');
}

const TITULO = 'Pessoa Fictícia · Full Stack Developer';
const DESCRICAO_PT =
  'Full Stack Developer Frase fictícia, trocada pelo texto real antes de publicar. Júnior · Java e React · remoto ou híbrido.';
const DESCRICAO_EN =
  'Full Stack Developer Sample sentence, replaced by the real text before publishing. Junior · Java and React · remote or hybrid.';

describe('prévia do link (R-07)', () => {
  it.each([
    ['pt/index.html', DESCRICAO_PT, 'https://portfolio.test/pt/', 'pt_BR', 'en_US', 'pt'],
    ['en/index.html', DESCRICAO_EN, 'https://portfolio.test/en/', 'en_US', 'pt_BR', 'en'],
    // Quem cola só o domínio manda a raiz: o robô não roda o script que leva ao idioma.
    ['index.html', DESCRICAO_PT, 'https://portfolio.test/', 'pt_BR', 'en_US', 'pt'],
  ])('%s diz o que é, em que idioma e com que imagem', async (...caso) => {
    const [arquivo, descricao, endereco, locale, outro, idioma] = caso;
    const pagina = await abrir(arquivo);
    const imagem = `https://portfolio.test/midia/previa-${idioma}.png`;

    expect({
      'og:type': metas(pagina, 'og:type'),
      'og:site_name': metas(pagina, 'og:site_name'),
      'og:title': metas(pagina, 'og:title'),
      'og:description': metas(pagina, 'og:description'),
      'og:url': metas(pagina, 'og:url'),
      'og:locale': metas(pagina, 'og:locale'),
      'og:locale:alternate': metas(pagina, 'og:locale:alternate'),
      'og:image': metas(pagina, 'og:image'),
      'og:image:width': metas(pagina, 'og:image:width'),
      'og:image:height': metas(pagina, 'og:image:height'),
      'og:image:alt': metas(pagina, 'og:image:alt'),
      'twitter:card': metas(pagina, 'twitter:card'),
      'twitter:image': metas(pagina, 'twitter:image'),
    }).toEqual({
      'og:type': ['website'],
      'og:site_name': ['Pessoa Fictícia'],
      'og:title': [TITULO],
      'og:description': [descricao],
      'og:url': [endereco],
      'og:locale': [locale],
      'og:locale:alternate': [outro],
      'og:image': [imagem],
      'og:image:width': ['1200'],
      'og:image:height': ['630'],
      'og:image:alt': [TITULO],
      'twitter:card': ['summary_large_image'],
      'twitter:image': [imagem],
    });
  });

  it('sem a imagem de um idioma, só a página dele sai sem imagem, com o cartão pequeno', async () => {
    const semImagem = await abrir('pt/index.html', { en: EN });

    expect(semImagem.head.querySelectorAll('meta[property^="og:image"]')).toHaveLength(0);
    expect(metas(semImagem, 'twitter:image')).toEqual([]);
    expect(metas(semImagem, 'twitter:card')).toEqual(['summary']);
    expect(metas(semImagem, 'og:title')).toEqual([TITULO]);
    expect(metas(await abrir('en/index.html', { en: EN }), 'og:image')).toHaveLength(1);
  });
});

describe('buscadores (R-07)', () => {
  it.each([
    ['pt/index.html', DESCRICAO_PT],
    ['en/index.html', DESCRICAO_EN],
    ['index.html', DESCRICAO_PT],
  ])('%s tem uma descrição, tirada do conteúdo', async (arquivo, descricao) => {
    expect(metas(await abrir(arquivo), 'description')).toEqual([descricao]);
  });

  it.each([
    ['pt/index.html', 'https://portfolio.test/pt/'],
    ['en/index.html', 'https://portfolio.test/en/'],
    ['index.html', 'https://portfolio.test/'],
  ])('%s tem o próprio endereço como canônico', async (arquivo, endereco) => {
    expect(links(await abrir(arquivo), 'canonical')).toEqual([[null, endereco]]);
  });

  // O Google só aceita os alternativos quando todas as páginas do conjunto dizem o mesmo.
  it.each(['pt/index.html', 'en/index.html', 'index.html'])(
    '%s declara os dois idiomas, e a raiz para os demais',
    async (arquivo) => {
      expect(links(await abrir(arquivo), 'alternate')).toEqual([
        ['pt-BR', 'https://portfolio.test/pt/'],
        ['en', 'https://portfolio.test/en/'],
        ['x-default', 'https://portfolio.test/'],
      ]);
    },
  );

  it.each(['404.html', 'en/404.html'])('%s não tem nada disso', async (arquivo) => {
    const pagina = await abrir(arquivo);

    expect(
      pagina.querySelectorAll(
        'meta[property], meta[name="description"], meta[name^="twitter:"], link[rel="canonical"], link[rel="alternate"], script[type="application/ld+json"]',
      ),
    ).toHaveLength(0);
    expect(metas(pagina, 'robots')).toEqual(['noindex']);
  });
});

describe('dados estruturados (R-07)', () => {
  it.each(['pt/index.html', 'en/index.html'])('%s descreve a pessoa', async (arquivo) => {
    expect(dados(await abrir(arquivo))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: 'Pessoa Fictícia',
      jobTitle: 'Full Stack Developer',
      url: 'https://portfolio.test',
      sameAs: ['https://exemplo.test/github', 'https://exemplo.test/linkedin'],
    });
  });

  // O nome do site na busca só vale na raiz do domínio.
  it('a raiz descreve o site', async () => {
    expect(dados(await abrir('index.html'))).toEqual({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Pessoa Fictícia',
      url: 'https://portfolio.test',
    });
  });
});

// Nas fixtures o título é igual nos dois idiomas, e a troca de um pelo outro não apareceria.
describe('com um título em cada idioma', () => {
  const IGUAIS = "titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' }";
  const DIFERENTES = "titulo: { pt: 'Pessoa Desenvolvedora', en: 'Developer' }";
  let raiz: string;

  beforeEach(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'titulos-')));
    cpSync(FIXTURES, join(raiz, 'conteudo'), { recursive: true });
    const site = join(raiz, 'conteudo/site.ts');
    writeFileSync(site, readFileSync(site, 'utf8').replace(IGUAIS, DIFERENTES));
    vi.spyOn(process, 'cwd').mockReturnValue(raiz);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(raiz, { recursive: true, force: true });
  });

  it.each([
    ['pt/index.html', 'Pessoa Desenvolvedora'],
    ['en/index.html', 'Developer'],
  ])('%s usa o do idioma dela na aba, na prévia e nos dados', async (arquivo, titulo) => {
    const imagens = { pt: PT, en: EN };
    const paginas = await gerarPaginas(SITE, { ...ARQUIVOS, imagens }, 'conteudo');
    const pagina = lerHtml(paginas.get(arquivo) ?? '');

    expect(pagina.querySelector('title')?.textContent).toBe(`Pessoa Fictícia · ${titulo}`);
    expect(metas(pagina, 'og:title')).toEqual([`Pessoa Fictícia · ${titulo}`]);
    expect(metas(pagina, 'og:image:alt')).toEqual([`Pessoa Fictícia · ${titulo}`]);
    expect(dados(pagina)).toMatchObject({ '@type': 'Person', jobTitle: titulo });
  });
});

describe('o e-mail fica só no contato (R-06 e R-07)', () => {
  it.each(['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'])(
    '%s não o traz no <head>, onde ficam também os dados estruturados',
    async (arquivo) => {
      const [cabeca] = (await gerar(arquivo)).split('</head>');

      expect(cabeca).not.toMatch(/contato@exemplo\.test|mailto:/);
    },
  );

  it('os dados estruturados ficam mesmo no <head>', async () => {
    expect((await gerar('pt/index.html')).split('</head>')[0]).toContain('"@type":"Person"');
  });

  it('controle: o e-mail das fixtures é o que a página mostra no contato', async () => {
    expect((await gerar('pt/index.html')).split('</head>')[1]).toContain('contato@exemplo.test');
  });
});
