// Prova da linha "Nada em linha" do CONSTRAINTS.md: o HTML é lido com um analisador de
// HTML, e não com expressão regular, e o caso que o lint não vê (um <script> com texto,
// feito pelo React) também é acusado. O dist/ de verdade é conferido em
// tests/seguranca/conferir-build.test.ts.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { text } from 'node:stream/consumers';
import React, { type ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { describe, expect, it } from 'vitest';
import { acharEmLinha, acharEmbutidos } from '../../scripts/conferir-em-linha.mjs';

const LD_JSON = '<script type="application/ld+json">{"name":"a \\u003c b"}</script>';

async function doReact(no: ReactNode): Promise<string> {
  const { prelude } = await prerenderToNodeStream(no);
  return text(prelude);
}

describe('nada em linha: casos limpos', () => {
  it.each([
    [
      'script e estilo por arquivo',
      '<link rel="stylesheet" href="/a.css"><script src="/a.js"></script>',
    ],
    ['um bloco ld+json', LD_JSON],
    ['texto que fala de código', '<p>style="x" onclick="y" javascript:z &lt;script&gt;</p>'],
    ['um link de e-mail', '<a href="mailto:a@exemplo.test">a</a>'],
    ['atributo data-', '<p data-estilo="javascript:">a</p>'],
    ['um texto alternativo com "JavaScript:"', '<img alt="JavaScript: guia" src="/a.png">'],
    ['um rótulo com "Data:"', '<p aria-label="Data: 2024" title="Data: 2024">a</p>'],
    ['uma descrição com "JavaScript:"', '<meta name="description" content="JavaScript: guia">'],
  ])('aceita %s', (_caso, html) => {
    expect(acharEmLinha(html)).toEqual([]);
  });
});

describe('nada em linha: casos que violam', () => {
  it.each([
    ['script comum', '<script>alert(1)</script>', '<script> em linha'],
    [
      'script com o type em maiúsculas',
      '<SCRIPT TYPE=Module>alert(1)</SCRIPT>',
      '<script> em linha',
    ],
    ['importmap', '<script type="importmap">{"imports":{}}</script>', '<script> em linha'],
    ['script com src e conteúdo', '<script src="/a.js">alert(1)</script>', '<script> em linha'],
    ['script dentro de um svg', '<svg><script>alert(1)</script></svg>', '<script> em linha'],
    [
      'script dentro de um template',
      '<template><script>alert(1)</script></template>',
      '<script> em linha',
    ],
    [
      'script dentro de dois templates',
      '<template><template><script>a</script></template></template>',
      '<script> em linha',
    ],
    ['estilo dentro de um noscript', '<noscript><style>p{}</style></noscript>', '<style>'],
    ['elemento style', '<style>p{color:red}</style>', '<style>'],
    ['atributo style', '<p style="color:red">a</p>', 'atributo style'],
    ['atributo style vazio', '<p STYLE>a</p>', 'atributo style'],
    ['onclick', '<button onclick="a()">a</button>', 'atributo onclick'],
    ['onerror sem aspas', '<img src=x onerror=alert(1)>', 'atributo onerror'],
    ['onload no body', '<body onload="a()">', 'atributo onload'],
    ['srcdoc', '<iframe srcdoc="<p>a</p>"></iframe>', 'atributo srcdoc'],
    ['href javascript:', '<a href="javascript:alert(1)">a</a>', 'javascript:'],
    ['href javascript: disfarçado', '<a href=" JaVa&#10;Script&#58;alert(1)">a</a>', 'javascript:'],
    [
      'xlink:href javascript:',
      '<svg><a xlink:href="javascript:alert(1)">a</a></svg>',
      'javascript:',
    ],
    ['formaction javascript:', '<button formaction="javascript:a()">a</button>', 'javascript:'],
    [
      'meta refresh para javascript:',
      '<meta http-equiv="refresh" content="0; URL=\'javascript:a()\'">',
      'javascript:',
    ],
    ['imagem data:', `<img alt="" src="${['data', 'image/png'].join(':')};base64,AAAA">`, 'data:'],
    ['script data:', '<script src="data:,alert(1)"></script>', 'data:'],
    ['srcset com data:', '<img alt="" srcset="/a.png 1x, data:,x 2x">', 'data:'],
    ['data: dentro de url()', '<svg><path fill="url( \'data:,x\')" /></svg>', 'data:'],
    ['dois blocos ld+json', `${LD_JSON}${LD_JSON}`, 'mais de um'],
    ['ld+json que não é JSON', '<script type="application/ld+json">{a}</script>', 'JSON inválido'],
    ['ld+json vazio', '<script type="application/ld+json"></script>', 'JSON inválido'],
    ['ld+json com <', '<script type="application/ld+json">{"a":"b < c"}</script>', 'tem um "<"'],
    [
      'ld+json com </script>',
      '<script type="application/ld+json">{"a":"</script><p>"}</script>',
      'JSON inválido',
    ],
  ])('acusa %s', (_caso, html, motivo) => {
    expect(acharEmLinha(html)).toContainEqual(expect.stringContaining(motivo));
  });
});

describe('nada em linha: <noscript>', () => {
  // Com JavaScript, o navegador lê o conteúdo do <noscript> como texto, e o </noscript> de
  // dentro do title o fecha: o script de depois roda. O analisador lê como sem JavaScript.
  it.each([
    ['vazio', '<noscript></noscript>'],
    ['que esconde um script', '<noscript><p title="</noscript><script>alert(1)</script>">'],
    ['no <head>', '<head><noscript><link rel="stylesheet" href="/a.css"></noscript></head>'],
    ['num template', '<template><noscript>a</noscript></template>'],
  ])('recusa um <noscript> %s', (_caso, html) => {
    expect(acharEmLinha(html)).toContainEqual(expect.stringContaining('<noscript>'));
  });
});

describe('nada em linha: elementos que escondem ou trocam o conteúdo', () => {
  it.each([
    ['<select>', '<select><option>a</option></select>'],
    ['<animate>', '<svg><a><animate attributeName="href" values="a;javascript:b()" /></a></svg>'],
    ['<set>', '<svg><image><set attributeName="href" to="//evil.test/a" /></image></svg>'],
  ])('recusa %s', (nome, html) => {
    expect(acharEmLinha(html)).toContainEqual(`${nome} não é aceito`);
  });
});

describe('nada em linha: url() num atributo', () => {
  it.each(['url(#a)', 'URL( "#a" )', "url('#a') none"])('aceita fill="%s"', (valor) => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><path fill='${valor.replaceAll("'", '&#39;')}' /></svg>`;
    expect(acharEmLinha(svg)).toEqual([]);
  });

  it('aceita um texto que fala de url()', () => {
    expect(acharEmLinha('<img alt="o url(a) do CSS" src="/a.png">')).toEqual([]);
  });

  it.each([
    'url(https://evil.test/a.svg#b)',
    'url(/a.svg#b)',
    'url( &quot;//evil.test/a&quot;)',
    'URL(a)',
    'url(#a) url(//evil.test/b)',
  ])('recusa mask="%s"', (valor) => {
    expect(acharEmLinha(`<svg><path mask="${valor}" /></svg>`)).toContainEqual(
      expect.stringContaining('url() que não é url(#…) em mask'),
    );
  });
});

describe('nada em linha: SVG e XML, lidos como o navegador os lê', () => {
  const svg = (dentro: string) => `<svg xmlns="http://www.w3.org/2000/svg">${dentro}</svg>`;

  it.each(['<?xml version="1.0"?>', "<?xml version='1.0' encoding='utf-8'?>", ''])(
    'aceita um desenho que começa com "%s"',
    (comeco) => {
      expect(acharEmLinha(comeco + svg('<path d="M0 0" />'), 'xml')).toEqual([]);
    },
  );

  it('aceita um desenho com a declaração do XML', () => {
    const texto = `<?xml version="1.0" encoding="UTF-8"?>${svg('<a href="#b"><path d="M0 0" /></a>')}`;
    expect(acharEmLinha(texto, 'xml')).toEqual([]);
  });

  it.each([
    ['script', svg('<script>alert(1)</script>'), '<script> em linha'],
    [
      'script com prefixo, que só o XML reconhece',
      '<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:script>alert(1)</s:script></s:svg>',
      '<script> em linha',
    ],
    [
      'script que o HTML leria como texto',
      svg('<title><textarea><script>alert(1)</script></textarea></title>'),
      '<script> em linha',
    ],
    [
      'encoding que não é UTF-8',
      `<?xml version="1.0" encoding="UTF-16"?>${svg('')}`,
      'encoding UTF-16',
    ],
    [
      'encoding que não é UTF-8, com aspas simples e espaços',
      `<?xml version='1.0' encoding = 'iso-2022-jp' ?>${svg('')}`,
      'encoding iso-2022-jp',
    ],
    ['onload', svg('<g onload="alert(1)" />'), 'atributo onload'],
    ['estilo', svg('<style>a{}</style>'), '<style>'],
    [
      'folha de estilo por instrução',
      `<?xml-stylesheet href="/a.css"?>${svg('')}`,
      'xml-stylesheet',
    ],
    [
      'DOCTYPE, que pode pôr atributos escondidos',
      `<!DOCTYPE svg [<!ATTLIST svg onload CDATA "alert(1)">]>${svg('')}`,
      'DOCTYPE',
    ],
  ])('acusa %s', (_caso, texto, motivo) => {
    expect(acharEmLinha(texto, 'xml')).toContainEqual(expect.stringContaining(motivo));
  });
});

describe('nada em linha: o que o React gera e o lint não vê', () => {
  it('acusa <script>{texto}</script>', async () => {
    const texto = 'alert(1)';
    const achados = acharEmLinha(await doReact(<script>{texto}</script>));
    expect(achados).toContainEqual(expect.stringContaining('<script> em linha'));
  });

  it("acusa dangerouslySetInnerHTML por React['createElement']", async () => {
    const propriedades = Object.fromEntries([
      [['dangerously', 'SetInnerHTML'].join(''), { __html: '<img src=x onerror=alert(1)>' }],
    ]);
    const achados = acharEmLinha(await doReact(React['createElement']('p', propriedades)));
    expect(achados).toContainEqual(expect.stringContaining('atributo onerror'));
  });

  it('acusa o atributo style de um componente', async () => {
    const achados = acharEmLinha(await doReact(<p style={{ margin: 0 }}>a</p>));
    expect(achados).toContainEqual(expect.stringContaining('atributo style'));
  });

  it('acusa o script que o React põe em linha com bootstrapScriptContent', async () => {
    const { prelude } = await prerenderToNodeStream(<p>a</p>, { bootstrapScriptContent: 'a()' });
    const achados = acharEmLinha(await text(prelude));
    expect(achados).toContainEqual(expect.stringContaining('<script> em linha'));
  });
});

describe('ativos embutidos nos arquivos do navegador', () => {
  it.each([
    // O SVG sem base64 é texto: a verificação de dados pessoais o lê e deixa passar.
    ['imagem no JavaScript', 'const a="data:image/svg+xml,%3csvg%3e"'],
    // O esquema e o tipo montados por partes, para este arquivo não ter uma imagem embutida.
    [
      'imagem em base64 no JavaScript',
      `const a="${['data', 'image/svg+xml'].join(':')};base64,AAAA"`,
    ],
    ['fonte no CSS', '@font-face{src:url(data:font/woff2;base64,AAAA)}'],
    ['url() com aspas e sem tipo', 'a{background:url( "data:,x")}'],
  ])('acusa %s', (_caso, texto) => {
    expect(acharEmbutidos(texto)).toContainEqual(expect.stringContaining('data:'));
  });

  it.each([
    ['ativo por arquivo', 'a{background:url(/assets/a-abc.svg)}'],
    ['uma chave chamada data', 'const a={data:1,b:"data: x"}'],
  ])('aceita %s', (_caso, texto) => {
    expect(acharEmbutidos(texto)).toEqual([]);
  });
});
