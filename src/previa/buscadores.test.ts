// O mapa do site, o robots.txt e a pessoa dos dados estruturados (R-07), em funções puras.
import { describe, expect, it } from 'vitest';
import { lerXml } from '../../scripts/ler-html.mjs';
import { mapaDoSite, pessoa, robotsDoSite } from './buscadores';

const SITE = 'https://portfolio.test';
const TOPO = { nome: 'Pessoa Fictícia', titulo: { pt: 'Título', en: 'Title' } };

describe('mapa do site', () => {
  const paginas = [...lerXml(mapaDoSite(SITE)).querySelectorAll('url')];

  it('lista só o início de cada idioma, sem a raiz e sem as 404', () => {
    expect(paginas.map((pagina) => pagina.querySelector('loc')?.textContent)).toEqual([
      'https://portfolio.test/pt/',
      'https://portfolio.test/en/',
    ]);
  });

  it('cada página declara os dois idiomas, e a raiz para os demais', () => {
    const alternativas = paginas.map((pagina) =>
      [...pagina.getElementsByTagNameNS('http://www.w3.org/1999/xhtml', 'link')].map((link) =>
        ['rel', 'hreflang', 'href'].map((atributo) => link.getAttribute(atributo)),
      ),
    );
    const esperadas = [
      ['alternate', 'pt-BR', 'https://portfolio.test/pt/'],
      ['alternate', 'en', 'https://portfolio.test/en/'],
      ['alternate', 'x-default', 'https://portfolio.test/'],
    ];

    expect(alternativas).toEqual([esperadas, esperadas]);
  });

  it('usa o formato do sitemaps.org', () => {
    const raiz = lerXml(mapaDoSite(SITE)).documentElement;

    expect([raiz.localName, raiz.namespaceURI]).toEqual([
      'urlset',
      'http://www.sitemaps.org/schemas/sitemap/0.9',
    ]);
  });
});

describe('robots.txt', () => {
  // Um Disallow na prévia esconderia do buscador o noindex, que vem no cabeçalho.
  it('libera o site inteiro e aponta para o mapa', () => {
    expect(robotsDoSite(SITE)).toBe(
      'User-agent: *\nAllow: /\n\nSitemap: https://portfolio.test/sitemap.xml\n',
    );
  });
});

describe('pessoa dos dados estruturados', () => {
  it('usa o título do idioma da página', () => {
    expect(pessoa('en', TOPO, {}, SITE)).toMatchObject({ jobTitle: 'Title' });
    expect(pessoa('pt', TOPO, {}, SITE)).toMatchObject({ jobTitle: 'Título' });
  });

  it('sem o LinkedIn, traz só o GitHub', () => {
    expect(pessoa('pt', TOPO, { github: 'https://exemplo.test/g' }, SITE)).toMatchObject({
      sameAs: ['https://exemplo.test/g'],
    });
  });

  it('sem nenhum dos dois, não traz a lista', () => {
    expect(pessoa('pt', TOPO, {}, SITE)).not.toHaveProperty('sameAs');
  });

  it('não repassa o e-mail do contato', () => {
    const contato = { email: 'contato@exemplo.test', github: 'https://exemplo.test/g' };

    expect(JSON.stringify(pessoa('pt', TOPO, contato, SITE))).not.toContain('contato@');
  });
});
