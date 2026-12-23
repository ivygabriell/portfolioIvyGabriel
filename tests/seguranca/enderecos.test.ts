// Prova de que nada na página carrega de outro endereço, fora o script da medição na
// produção (CONSTRAINTS.md, "Sem rastro de quem visita" e "CSP e cabeçalhos"), e de que os
// links e os endereços do próprio site estão certos.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { describe, expect, it } from 'vitest';
import {
  conferirEnderecos,
  conferirMapa,
  conferirRobots,
  enderecosDoSite,
} from '../../scripts/conferir-enderecos.mjs';

const PREVIA = { siteUrl: 'https://previa.test', token: null };
const PRODUCAO = { siteUrl: 'https://portfolio.test', token: 'token-falso' };
const MEDICAO = '<script src="https://static.cloudflareinsights.com/beacon.min.js"></script>';

describe('endereços: casos limpos', () => {
  it.each([
    [
      'script e estilo do site',
      '<link rel="stylesheet" href="/a.css"><script src="/a.js"></script>',
    ],
    ['imagens do site', '<img alt="" src="/a.png" srcset="/a.png 1x, /b.png 2x">'],
    ['link para fora', '<a href="https://exemplo.test/a">a</a>'],
    ['link de e-mail', '<a href="mailto:a@exemplo.test">a</a>'],
    ['links do site', '<a href="/pt/#contato">a</a><a href="#topo">b</a>'],
    ['link do SVG', '<svg><a xlink:href="https://exemplo.test/"><use href="#b" /></a></svg>'],
    [
      'canonical e alternate do site',
      '<link rel="canonical" href="https://previa.test/pt/"><link rel="alternate" hreflang="en" href="https://previa.test/en/">',
    ],
    [
      'outras meta',
      '<meta charset="utf-8"><meta name="description" content="https://exemplo.test">',
    ],
  ])('aceita %s', (_caso, html) => {
    expect(conferirEnderecos(html, PREVIA)).toEqual([]);
  });

  it('aceita um preload com medidas de tela', () => {
    const html = '<link rel="preload" as="image" imagesrcset="/a.png 1.5x, /b.png 800w">';
    expect(conferirEnderecos(html, PREVIA)).toEqual([]);
  });

  it('aceita o script da medição na produção', () => {
    expect(conferirEnderecos(MEDICAO, PRODUCAO)).toEqual([]);
  });

  it('aceita o alternate do mapa do site, em XML', () => {
    const xml =
      '<urlset xmlns:x="http://www.w3.org/1999/xhtml"><x:link rel="alternate" href="https://previa.test/en/" /></urlset>';
    expect(conferirEnderecos(xml, PREVIA, 'xml')).toEqual([]);
  });
});

describe('endereços: recursos de outra origem', () => {
  it.each([
    ['script', '<script src="https://evil.test/a.js"></script>'],
    ['script sem o protocolo', '<script src="//evil.test/a.js"></script>'],
    ['script com uma tabulação entre as barras', '<script src="/&#9;/evil.test/a.js"></script>'],
    [
      'script com uma quebra de linha entre as barras',
      '<script src="/&#10;/evil.test/a.js"></script>',
    ],
    ['script com barra invertida', '<script src="/\\evil.test/a.js"></script>'],
    ['script com espaço antes', '<script src=" https://evil.test/a.js"></script>'],
    ['script com http', '<script src="http://evil.test/a.js"></script>'],
    ['script com um endereço inválido', '<script src="https://["></script>'],
    ['script com blob:', '<script src="blob:https://previa.test/a"></script>'],
    [
      'script com blob: no endereço usado para resolver',
      '<script src="blob:https://site.invalid/a"></script>',
    ],
    ['script do SVG', '<svg><script xlink:href="//evil.test/a.js"></script></svg>'],
    [
      'script dentro de um template',
      '<template><script src="//evil.test/a.js"></script></template>',
    ],
    ['link de estilo', '<link rel="stylesheet" href="//evil.test/a.css">'],
    ['link sem rel', '<link href="//evil.test/a.css">'],
    [
      'link com rel alternate e stylesheet',
      '<link rel="alternate stylesheet" href="https://previa.test/a.css">',
    ],
    ['link de preconnect', '<link rel="preconnect" href="https://evil.test">'],
    ['link com imagesrcset', '<link rel="preload" as="image" imagesrcset="//evil.test/a.png 1x">'],
    ['img', '<img alt="" src="//evil.test/a.png">'],
    ['img com srcset', '<img alt="" srcset="/a.png 1x,//evil.test/a.png 2x">'],
    ['iframe', '<iframe src="https://evil.test/"></iframe>'],
    ['object', '<object data="//evil.test/a"></object>'],
    ['embed', '<embed src="//evil.test/a">'],
    ['source', '<video><source src="//evil.test/a"></video>'],
    ['video', '<video src="//evil.test/a"></video>'],
    ['poster do vídeo', '<video poster="//evil.test/a.png"></video>'],
    ['audio', '<audio src="//evil.test/a"></audio>'],
    ['form', '<form action="https://evil.test/"></form>'],
    ['formaction', '<button formaction="//evil.test/">a</button>'],
    ['ping de um link', '<a href="/pt/" ping="https://evil.test/">a</a>'],
    ['use do SVG', '<svg><use href="//evil.test/a.svg#b" /></svg>'],
    ['imagem de fundo antiga', '<body background="//evil.test/a.png">'],
  ])('acusa %s', (_caso, html) => {
    expect(conferirEnderecos(html, PREVIA)).toContainEqual(
      expect.stringContaining('de outro endereço'),
    );
  });

  // Em /pt/, "assets/a.js" vira /pt/assets/a.js, que não existe.
  it.each([
    ['script', '<script src="assets/a.js"></script>'],
    ['script com ./', '<script src="./assets/a.js"></script>'],
    ['estilo', '<link rel="stylesheet" href="assets/a.css">'],
    ['imagem', '<img alt="" src="a.png">'],
    ['srcset', '<img alt="" srcset="/a.png 1x, b.png 2x">'],
    ['endereço vazio', '<img alt="" src="">'],
  ])('acusa %s sem a "/" inicial', (_caso, html) => {
    expect(conferirEnderecos(html, PREVIA)).toContainEqual(
      expect.stringContaining('sem a "/" inicial'),
    );
  });

  it('acusa o imagesrcset de um link alternate, que não é o endereço do site', () => {
    const html =
      '<link rel="alternate" href="https://previa.test/en/" imagesrcset="//evil.test/a.png 1x">';
    expect(conferirEnderecos(html, PREVIA)).toEqual([
      expect.stringContaining('link de outro endereço'),
    ]);
  });

  it.each([
    ['script', '<s:script href="//evil.test/a.js" />'],
    ['image', '<s:image xmlns:l="http://www.w3.org/1999/xlink" l:href="//evil.test/a.png" />'],
  ])('acusa o %s de um SVG com prefixo, lido como XML', (nome, dentro) => {
    const svg = `<s:svg xmlns:s="http://www.w3.org/2000/svg">${dentro}</s:svg>`;
    expect(conferirEnderecos(svg, PREVIA, 'xml')).toEqual([
      expect.stringMatching(new RegExp(`^${nome} de outro endereço`)),
    ]);
  });

  it('acusa o script da medição na prévia', () => {
    expect(conferirEnderecos(MEDICAO, PREVIA)).toHaveLength(1);
  });

  it.each([
    ['outro arquivo do mesmo endereço', MEDICAO.replace('beacon.min.js', 'outro.js')],
    ['o endereço num <iframe>', MEDICAO.replaceAll('script', 'iframe')],
  ])('na produção, acusa %s', (_caso, html) => {
    expect(conferirEnderecos(html, PRODUCAO)).toHaveLength(1);
  });
});

describe('endereços: o que muda para onde a página aponta', () => {
  it.each([
    ['<base>', '<base href="/">', '<base>'],
    ['meta http-equiv', '<meta http-equiv="refresh" content="0; url=/pt/">', 'http-equiv'],
    ['meta http-equiv em maiúsculas', '<META HTTP-EQUIV="Content-Security-Policy">', 'http-equiv'],
    ['meta referrer', '<meta name=" Referrer" content="unsafe-url">', 'referrer'],
  ])('recusa %s', (_caso, html, motivo) => {
    expect(conferirEnderecos(html, PREVIA)).toContainEqual(expect.stringContaining(motivo));
  });

  it.each([
    ['http', '<a href="http://exemplo.test/">a</a>'],
    ['tel', '<a href="tel:0">a</a>'],
    ['javascript', '<a href="javascript:a()">a</a>'],
    ['um endereço inválido', '<a href="https://[">a</a>'],
  ])('recusa um link com %s', (_caso, html) => {
    expect(conferirEnderecos(html, PREVIA)).toContainEqual(
      expect.stringContaining('link que não é'),
    );
  });
});

describe('endereços do próprio site', () => {
  it.each([
    ['canonical', '<link rel="canonical" href="https://outro.test/pt/">'],
    ['canonical sem o domínio', '<link rel="canonical" href="/pt/">'],
    ['alternate', '<link rel="Alternate" hreflang="en" href="https://outro.test/en/">'],
    [
      'dados estruturados',
      '<script type="application/ld+json">{"url":"https://outro.test"}</script>',
    ],
  ])('acusa %s diferente do SITE_URL', (_caso, html) => {
    expect(conferirEnderecos(html, PREVIA)).toContainEqual(expect.stringContaining('SITE_URL'));
  });

  it.each([
    'og:url',
    'og:image',
    'og:image:url',
    'og:image:secure_url',
    'twitter:url',
    'twitter:image',
    'twitter:image:src',
    ' OG:Image ',
  ])('acusa a meta %s diferente do SITE_URL, em property ou em name', (nome) => {
    const metas = ['property', 'name'].map(
      (atributo) => `<meta ${atributo}="${nome}" content="https://outro.test/a.png">`,
    );
    expect(conferirEnderecos(metas.join(''), PREVIA)).toHaveLength(2);
  });

  it.each([
    ['sem o domínio', '/a.png'],
    ['com http', 'http://previa.test/a.png'],
    ['com o domínio do site antes do @', 'https://previa.test@outro.test/a.png'],
    ['com o domínio do site no começo de outro', 'https://previa.test.outro.test/a.png'],
    [
      'com barra invertida, que cada leitor entende de um jeito',
      'https://previa.test\\@outro.test/a.png',
    ],
    ['com usuário e senha', 'https://u:p@previa.test/a.png'],
    ['sem as barras', 'https:previa.test/a.png'],
    ['dentro de um blob', 'blob:https://previa.test/a'],
    ['com barra invertida no caminho', String.raw`https://previa.test/midia\a.png`],
    ['com um caminho que volta', 'https://previa.test/midia/../a.png'],
    ['com espaço em volta', ' https://previa.test/a.png '],
    ['vazia', ''],
  ])('acusa a og:image %s', (_caso, endereco) => {
    const html = `<meta property="og:image" content="${endereco}">`;
    expect(conferirEnderecos(html, PREVIA)).toHaveLength(1);
  });

  it('controle: aceita a og:url e a og:image do site, e não lê endereço em outra meta', () => {
    const html =
      '<meta property="og:url" content="https://previa.test/pt/"><meta property="og:image" content="https://previa.test/a.png"><meta property="og:image:alt" content="https://outro.test"><meta property="og:title" content="a">';
    expect(conferirEnderecos(html, PREVIA)).toEqual([]);
  });

  it('acusa cada página de outro domínio no mapa, com e sem prefixo', () => {
    const xml =
      '<urlset xmlns:s="a"><url><loc>https://previa.test/pt/</loc></url><url><loc>https://outro.test/</loc></url><s:url><s:loc>/en/</s:loc></s:url></urlset>';
    expect(conferirEnderecos(xml, PREVIA, 'xml')).toHaveLength(2);
  });

  it('aceita o endereço do mapa numa linha só dele', () => {
    const xml = '<urlset><url><loc>\n  https://previa.test/pt/\n</loc></url></urlset>';
    expect(conferirEnderecos(xml, PREVIA, 'xml')).toEqual([]);
  });

  it('acusa o alternate de um mapa do site com prefixo, lido como XML', () => {
    const xml =
      '<urlset xmlns:x="http://www.w3.org/1999/xhtml"><x:link rel="alternate" href="https://outro.test/en/" /></urlset>';
    expect(conferirEnderecos(xml, PREVIA, 'xml')).toEqual([expect.stringContaining('SITE_URL')]);
  });

  it('lista o canonical, o alternate e a url dos dados estruturados', () => {
    const html =
      '<link rel="canonical" href="/a"><link rel="alternate" href="/b"><script type="application/ld+json">{"url":"/c"}</script>';
    expect(enderecosDoSite(html)).toEqual(['/a', '/b', '/c']);
  });

  it.each(['{"url":1}', '[]', 'null', '{"name":"a"}', '{'])(
    'não lista nada dos dados %s',
    (dados) => {
      expect(enderecosDoSite(`<script type="application/ld+json">${dados}</script>`)).toEqual([]);
    },
  );
});

describe('o mapa do site', () => {
  it('aceita o que tem uma página', () => {
    expect(conferirMapa('<urlset><url><loc>https://previa.test/pt/</loc></url></urlset>')).toEqual(
      [],
    );
  });

  // Sem nenhum <loc>, a conferência dos endereços passaria sem medir nada.
  it.each(['<urlset></urlset>', '<urlset><url></url></urlset>'])('acusa %s, sem página', (xml) => {
    expect(conferirMapa(xml)).toEqual(['mapa sem nenhuma página']);
  });
});

describe('o robots.txt', () => {
  const SITE = 'https://previa.test';
  const CERTO = `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`;

  it('aceita o que o build grava', () => {
    expect(conferirRobots(CERTO, SITE)).toEqual([]);
  });

  it.each([
    ['vazio', ''],
    ['com o mapa de outro domínio', CERTO.replace('previa.test', 'outro.test')],
    ['sem o domínio no mapa', CERTO.replace(SITE, '')],
    ['com outro mapa ao lado do certo', `${CERTO}Sitemap: https://outro.test/a.xml\n`],
    [
      'com outro mapa depois de um caractere invisível',
      `${CERTO}\uFEFFSitemap: https://outro.test/a`,
    ],
    // Um Disallow esconderia dos buscadores o noindex da prévia, e o site inteiro na produção.
    ['que fecha o site', CERTO.replace('Allow: /', 'Disallow: /')],
  ])('acusa um arquivo %s', (_caso, robots) => {
    expect(conferirRobots(robots, SITE)).toEqual([expect.stringContaining(`SITE_URL ${SITE}`)]);
  });
});
