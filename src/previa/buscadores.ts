// O que o site conta aos buscadores (R-07): os endereços de cada idioma, o mapa, o robots.txt e a
// pessoa dos dados estruturados. Todo endereço absoluto sai do SITE_URL do build.
import type { Site } from '../conteudo/esquemas';
import { INICIO, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

/** A página que escolhe o idioma pelo navegador (R-02). */
export const RAIZ = '/';

/**
 * As versões do início. O x-default é a raiz, que manda cada pessoa ao idioma do navegador dela.
 * https://developers.google.com/search/docs/specialty/international/localized-versions
 */
export const ALTERNATIVAS: readonly { hrefLang: string; caminho: string }[] = [
  { hrefLang: TEXTOS.pt.lang, caminho: INICIO.pt },
  { hrefLang: TEXTOS.en.lang, caminho: INICIO.en },
  { hrefLang: 'x-default', caminho: RAIZ },
];

/**
 * O sitemap.xml: só o início de cada idioma. A raiz só salta para um deles, e as 404 não entram
 * nos buscadores. O SITE_URL já vem conferido, só https:// e o domínio. Se o
 * domínio tivesse um &, o XML sairia inválido, e a conferência do dist/ pararia o build.
 * https://www.sitemaps.org/protocol.html
 */
export function mapaDoSite(siteUrl: string): string {
  const alternativas = ALTERNATIVAS.map(
    ({ hrefLang, caminho }) =>
      `    <xhtml:link rel="alternate" hreflang="${hrefLang}" href="${siteUrl}${caminho}"/>\n`,
  ).join('');
  const paginas = Object.values(INICIO).map(
    (caminho) => `  <url>\n    <loc>${siteUrl}${caminho}</loc>\n${alternativas}  </url>\n`,
  );
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${paginas.join('')}</urlset>
`;
}

/**
 * O robots.txt, igual na prévia e na produção. A prévia fica fora dos buscadores pelo cabeçalho
 * noindex, que eles só leem se puderem abrir a página: um Disallow aqui o esconderia.
 * https://developers.google.com/search/docs/crawling-indexing/block-indexing
 */
export function robotsDoSite(siteUrl: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}/sitemap.xml\n`;
}

/**
 * O nome do site na busca. O Google lê este bloco só na raiz do domínio. Como a raiz salta para
 * um idioma, as páginas dizem o mesmo nome no og:site_name, que ele também considera.
 * https://developers.google.com/search/docs/appearance/site-names
 */
export function site(nome: string, siteUrl: string) {
  return { '@context': 'https://schema.org', '@type': 'WebSite', name: nome, url: siteUrl };
}

/** A pessoa, no início de cada idioma. O e-mail do contato nunca entra (R-07). */
export function pessoa(
  idioma: Idioma,
  topo: Pick<Site['topo'], 'nome' | 'titulo'>,
  { github, linkedin }: Pick<Site['contato'], 'github' | 'linkedin'>,
  siteUrl: string,
) {
  const perfis = [github, linkedin].filter((perfil) => perfil !== undefined);
  return {
    '@context': 'https://schema.org',
    '@type': 'Person',
    name: topo.nome,
    jobTitle: topo.titulo[idioma],
    url: siteUrl,
    ...(perfis.length > 0 && { sameAs: perfis }),
  };
}
