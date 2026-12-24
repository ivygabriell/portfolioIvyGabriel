// As regras do CSS do site. Cada componente tem o próprio arquivo ao lado dele, e toda classe
// começa pelo nome do componente: o Rodape.css só tem .rodape e .rodape-*. Assim um estilo não
// vaza para outro componente, sem precisar de CSS Modules. Seletor solto (body, a) e classe
// comum (.botao) ficam só em src/estilos/.
import { globSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { describe, expect, it } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';

const semComentarios = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');

/** Rodape.css → rodape; NaoEncontrada.css → nao-encontrada. */
const prefixoDe = (arquivo: string) =>
  basename(arquivo, '.css')
    .replace(/(?<=[a-z])(?=[A-Z])/g, '-')
    .toLowerCase();

/** Os seletores de um CSS, também os de dentro de @media. */
function seletores(css: string): string[] {
  const pagina = lerHtml('<style></style>');
  const estilo = pagina.querySelector('style');
  if (estilo) estilo.textContent = css;
  let regrasLidas = 0;
  const ler = (regras: CSSRuleList): string[] =>
    [...regras].flatMap((regra) => {
      regrasLidas += 1;
      if ('selectorText' in regra) return String(regra.selectorText).split(/,(?![^(]*\))/);
      return 'cssRules' in regra ? ler(regra.cssRules as CSSRuleList) : [];
    });
  const lidos = pagina.styleSheets[0] ? ler(pagina.styleSheets[0].cssRules) : [];
  // O leitor descarta calado a regra que não entende: ela passaria sem ser conferida.
  const escritas = semComentarios(css).split('{').length - 1;
  if (regrasLidas !== escritas)
    throw new Error(`o leitor de CSS entendeu ${regrasLidas} de ${escritas} regras.`);
  return lidos.map((seletor) => seletor.trim());
}

/** Os seletores que não começam por uma classe do componente ou usam a de outro. */
function foraDoPrefixo(arquivo: string, css: string): string[] {
  const prefixo = prefixoDe(arquivo);
  const minha = new RegExp(`^${prefixo}(-[a-z0-9-]+)?$`);
  return seletores(css).filter((seletor) => {
    const classes = [...seletor.matchAll(/\.([\w-]+)/g)].map((achado) => achado[1] ?? '');
    return !seletor.startsWith('.') || !classes.every((classe) => minha.test(classe));
  });
}

const DOS_COMPONENTES = globSync('src/**/*.css').filter(
  (arquivo) => !arquivo.startsWith('src/estilos/'),
);

describe('CSS de cada componente', () => {
  it('controle: há arquivos para conferir', () => {
    expect(DOS_COMPONENTES).toContain('src/paginas/Rodape.css');
  });

  it.each(DOS_COMPONENTES)('%s só tem classes com o prefixo dele', (arquivo) => {
    expect(foraDoPrefixo(arquivo, readFileSync(arquivo, 'utf8'))).toEqual([]);
  });

  it.each(DOS_COMPONENTES)('%s entra na folha do site', (arquivo) => {
    expect(semComentarios(readFileSync('src/estilos/site.css', 'utf8'))).toContain(
      `@import '${arquivo.replace('src/', '../')}';`,
    );
  });

  it.each([
    ['uma classe sem o prefixo', '.caixa { color: red }', '.caixa'],
    ['um prefixo só parecido', '.rodapes { color: red }', '.rodapes'],
    ['um elemento solto', 'a { color: red }', 'a'],
    ['um seletor solto depois da vírgula', '.rodape, a { color: red }', 'a'],
    ['a classe de outro componente', '.rodape .menu { color: red }', '.rodape .menu'],
    ['uma classe dentro de @media', '@media (width >= 768px) { .caixa { color: red } }', '.caixa'],
  ])('controle: acusa %s', (_caso, css, acusado) => {
    expect(foraDoPrefixo('src/paginas/Rodape.css', css)).toEqual([acusado]);
  });

  it('controle: aceita o prefixo, o nome composto e um elemento dentro do componente', () => {
    expect(foraDoPrefixo('src/paginas/Rodape.css', '.rodape, .rodape-nome a:hover {}')).toEqual([]);
    expect(foraDoPrefixo('src/paginas/NaoEncontrada.css', '.nao-encontrada-peca {}')).toEqual([]);
  });

  it('controle: falha quando o leitor não entende uma regra', () => {
    expect(() => foraDoPrefixo('src/paginas/Rodape.css', '.rodape { a { color: red } }')).toThrow(
      'o leitor de CSS entendeu',
    );
  });
});

// O design-system.md: o código usa os tokens semânticos; os primitivos só os alimentam.
// As cores do sistema (Canvas, Highlight) e transparent não são do desenho, e passam.
// Os 148 nomes de cor do CSS: https://www.w3.org/TR/css-color-4/#named-colors
const NOMES_DE_COR = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
  blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk
  crimson cyan darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki
  darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue
  dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite
  gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki
  lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
  lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen
  magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen
  mediumslateblue mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream
  mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
  powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown
  seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen
  steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow yellowgreen
`
  .trim()
  .split(/\s+/);
const CORES_DIRETAS = new RegExp(
  [
    'var\\(\\s*--cor-',
    '#[0-9a-f]{3,8}\\b(?=[^{]*[;}])',
    '\\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix)\\(',
    `(?<=:[^;{}]*)(?<![\\w-])(?:${NOMES_DE_COR.join('|')})(?![\\w(-])`,
  ].join('|'),
  'gi',
);
const coresDiretas = (css: string) => semComentarios(css).match(CORES_DIRETAS) ?? [];

describe('cores', () => {
  const escritos = globSync('src/**/*.css').filter(
    (arquivo) => arquivo !== 'src/estilos/tokens.css',
  );

  it.each(escritos)('%s só usa tokens semânticos', (arquivo) => {
    expect(coresDiretas(readFileSync(arquivo, 'utf8'))).toEqual([]);
  });

  it.each([
    'var(--cor-tinta-900)',
    'var( --cor-tinta-900, currentcolor)',
    '#1b1613',
    'rgb(0 0 0)',
    'oklch(20% 0 0)',
    'black',
    'navy',
    'rebeccapurple',
  ])('controle: acusa %s', (cor) => {
    expect(coresDiretas(`.rodape { color: ${cor}; }`)).toHaveLength(1);
  });

  it('controle: a lista tem os 148 nomes, sem repetir', () => {
    expect(new Set(NOMES_DE_COR).size).toBe(148);
  });

  it('controle: não acusa token, cor do sistema, função nem palavra dentro de um nome', () => {
    const css =
      '.red-x { color: var(--texto-white); border: 1px solid Canvas; rotate: calc(tan(1deg)); }';
    expect(coresDiretas(css)).toEqual([]);
  });
});

// Um token que não existe vira o valor inicial, sem erro nenhum: um nome antigo ou digitado errado
// passaria calado. A imagem de prévia ainda é a da identidade antiga, até a issue #202.
const propriedadesUsadas = (css: string) =>
  [...semComentarios(css).matchAll(/var\(\s*(--[\w-]+)/g)].map(([, nome = '']) => nome);
const propriedadesDefinidas = (css: string) =>
  [...semComentarios(css).matchAll(/(?<=[{;]\s*)(--[\w-]+)\s*:/g)].map(([, nome = '']) => nome);

describe('propriedades', () => {
  const folhas = globSync('src/**/*.css').filter(
    (arquivo) => !/^src\/pecas\/|imagem-de-previa\.css$/.test(arquivo),
  );
  // As posições que só o navegador sabe são escritas pelo script, com setProperty.
  const scripts = globSync('src/**/*.{ts,tsx}').filter((arquivo) => !arquivo.includes('.test.'));
  const definidas = new Set([
    ...folhas.flatMap((arquivo) => propriedadesDefinidas(readFileSync(arquivo, 'utf8'))),
    ...scripts.flatMap((arquivo) =>
      [...readFileSync(arquivo, 'utf8').matchAll(/setProperty\(\s*'(--[\w-]+)'/g)].map(
        ([, nome = '']) => nome,
      ),
    ),
  ]);
  const semDefinicao = (css: string) =>
    propriedadesUsadas(css).filter((nome) => !definidas.has(nome));

  it.each(folhas)('%s só usa propriedades que existem', (arquivo) => {
    expect(semDefinicao(readFileSync(arquivo, 'utf8'))).toEqual([]);
  });

  it('controle: acusa um nome que ninguém define, e aceita um token', () => {
    expect(semDefinicao('.x { margin: var(--espaco-1) var( --espaco-99, 0px); }')).toEqual([
      '--espaco-99',
    ]);
  });
});
