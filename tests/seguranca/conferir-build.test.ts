// Prova do npm run check:build: o comando de verdade sobre o dist/ de cada ambiente, com
// um caso por conferência, para nenhuma ficar de fora do comando, e os casos em que não dá
// para medir. As regras de cada conferência têm os próprios testes nesta pasta.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { cpSync, globSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';
import { conferirMedicao, SCRIPT_DA_MEDICAO } from '../../scripts/conferir-medicao.mjs';

const CODIGO = { limpo: 0, achou: 1, naoMediu: 2 };
// O esquema e o tipo montados por partes, para este arquivo não ter uma imagem embutida.
const DATA_IMAGE = ['data', 'image/'].join(':');

let projeto: Projeto;

function ler(arquivo: string): string {
  return readFileSync(join(projeto.raiz, arquivo), 'utf8');
}

function trocar(arquivo: string, de: string, para: string): void {
  const antes = ler(arquivo);
  if (!antes.includes(de)) throw new Error(`${arquivo} não tem "${de}".`);
  projeto.escrever(arquivo, antes.replace(de, para));
}

function apagar(arquivo: string): void {
  rmSync(join(projeto.raiz, arquivo), { recursive: true });
}

beforeAll(() => {
  projeto = copiarProjeto();
  for (const variaveis of [PREVIA, PRODUCAO]) {
    const r = projeto.npmRun('build', variaveis);
    if (r.codigo !== 0) throw new Error(r.saida);
    renameSync(join(projeto.raiz, 'dist'), join(projeto.raiz, `pronto-${variaveis.AMBIENTE}`));
  }
});

afterAll(() => projeto.remover());

function restaurar(ambiente: 'previa' | 'producao'): void {
  rmSync(join(projeto.raiz, 'dist'), { recursive: true, force: true });
  cpSync(join(projeto.raiz, `pronto-${ambiente}`), join(projeto.raiz, 'dist'), { recursive: true });
}

describe('check:build na prévia', () => {
  beforeEach(() => restaurar('previa'));

  it('passa com o build limpo e diz quantas páginas leu', () => {
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.limpo);
    expect(r.saida).toContain('5 páginas');
  });

  it('acusa um script em linha, com o nome da página', () => {
    trocar('dist/en/404.html', '</main>', '</main><script>alert(1)</script>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/en/404.html: <script> em linha');
  });

  it('acusa uma página a mais com estilo em linha', () => {
    projeto.escrever('dist/extra.html', '<main style="margin:0">a</main>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/extra.html: atributo style');
  });

  it.each(['a.htm', 'a.xhtml', 'pagina', '.well-known/a.html', '.well-known/pagina'])(
    'acusa um script em linha em dist/%s',
    (arquivo) => {
      mkdirSync(join(projeto.raiz, 'dist/.well-known'));
      projeto.escrever(`dist/${arquivo}`, '<main>a</main><script>alert(1)</script>');
      const r = projeto.npmRun('check:build', PREVIA);
      expect(r.codigo, r.saida).toBe(CODIGO.achou);
      expect(r.saida).toContain(`dist/${arquivo}: `);
    },
  );

  it.each(['a.svg', 'a.xml'])('acusa um script em linha em dist/%s', (arquivo) => {
    projeto.escrever(
      `dist/${arquivo}`,
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    );
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain(`dist/${arquivo}: <script> em linha`);
  });

  it('aceita um SVG limpo', () => {
    projeto.escrever(
      'dist/a.svg',
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><path d="M0 0h1" /></svg>',
    );
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.limpo);
  });

  it('acusa uma imagem embutida numa página e mostra só o tipo e o tamanho, nunca o conteúdo', () => {
    const conteudo = 'QUFB'.repeat(10);
    trocar(
      'dist/index.html',
      '</main>',
      `</main><img alt="" src="${DATA_IMAGE}png;base64,${conteudo}">`,
    );
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain(`${DATA_IMAGE}png (62 caracteres)`);
    expect(r.saida).not.toContain(conteudo);
    expect(r.saida).not.toContain('base64,');
  });

  it('acusa um ativo embutido no JavaScript', () => {
    projeto.escrever('dist/assets/a.js', `const a = "${DATA_IMAGE}png;base64,AAAA";`);
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/assets/a.js: ativo embutido');
  });

  it('acusa um ativo embutido no CSS', () => {
    projeto.escrever('dist/assets/a.css', `a{background:url(${DATA_IMAGE}png;base64,AAAA)}`);
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/assets/a.css');
  });

  it('acusa um cabeçalho afrouxado', () => {
    trocar('dist/_headers', "script-src 'self'", "script-src 'self' 'unsafe-inline'");
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/_headers');
  });

  it('acusa um redirecionamento para fora', () => {
    projeto.escrever('dist/_redirects', '/es //evil.com 302\n');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/_redirects');
  });

  it('acusa um script de outro endereço', () => {
    trocar('dist/index.html', '</main>', '</main><script src="https://evil.com/a.js"></script>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/index.html: script de outro endereço');
  });

  it.each([
    ['o script', /src="(\/assets\/ilhas-[^"]+)"/],
    ['a folha de estilo', /href="(\/assets\/estilos-[^"]+)"/],
  ])('acusa a página em que %s está vazio', (_caso, padrao) => {
    const arquivo = padrao.exec(ler('dist/pt/index.html'))?.[1] ?? '';
    projeto.escrever(`dist${arquivo}`, '');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain(`dist/pt/index.html: ${arquivo} não existe ou está vazio`);
  });

  it('acusa a página com o endereço do script sem a "/" inicial', () => {
    trocar('dist/pt/index.html', 'src="/assets/ilhas', 'src="assets/ilhas');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/pt/index.html: script de outro endereço ou sem a "/" inicial');
  });

  it('acusa a página cujo script aponta para uma pasta', () => {
    const arquivo = /src="(\/assets\/ilhas-[^"]+)"/.exec(ler('dist/pt/index.html'))?.[1] ?? '';
    trocar('dist/pt/index.html', `src="${arquivo}"`, 'src="/assets/"');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/pt/index.html: /assets/ não existe');
  });

  it.each(['//evil.com/a.js', '/&#9;/evil.com/a.js'])(
    'acusa um script que parece local: src="%s"',
    (endereco) => {
      trocar('dist/index.html', '</main>', `</main><script src="${endereco}"></script>`);
      const r = projeto.npmRun('check:build', PREVIA);
      expect(r.codigo, r.saida).toBe(CODIGO.achou);
      expect(r.saida).toContain('dist/index.html: script de outro endereço');
    },
  );

  it('acusa um recurso de fora num SVG', () => {
    projeto.escrever(
      'dist/a.svg',
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://evil.com/a.png" /></svg>',
    );
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/a.svg: image de outro endereço');
  });

  // O que o site conta a quem mostra o link e aos buscadores (R-07).
  it.each([
    ['o og:url', 'dist/pt/index.html', 'property="og:url" content="https://previa.test/'],
    ['a og:image', 'dist/en/index.html', 'property="og:image" content="https://previa.test/'],
    ['a twitter:image', 'dist/index.html', 'name="twitter:image" content="https://previa.test/'],
    ['uma página do mapa', 'dist/sitemap.xml', '<loc>https://previa.test/'],
    ['o mapa no robots.txt', 'dist/robots.txt', 'Sitemap: https://previa.test/'],
  ])('acusa %s com outro domínio', (_caso, arquivo, trecho) => {
    trocar(arquivo, trecho, trecho.replace('previa.test', 'outro.test'));
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('1 achado(s)');
    expect(r.saida).toMatch(
      new RegExp(`${arquivo}: .*diferente do .*SITE_URL https://previa.test`),
    );
  });

  it('acusa a página cuja imagem de prévia não existe', () => {
    apagar('dist/midia/previa-en.png');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/en/index.html: /midia/previa-en.png não existe');
  });

  it('com o mapa malformado, falha dizendo o arquivo', () => {
    projeto.escrever('dist/sitemap.xml', '<urlset><url><loc>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('dist/sitemap.xml: ');
  });

  it('acusa o mapa sem nenhuma página', () => {
    projeto.escrever('dist/sitemap.xml', '<urlset></urlset>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/sitemap.xml: mapa sem nenhuma página');
  });

  it('acusa o dist/ da produção conferido como prévia', () => {
    restaurar('producao');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/_headers');
    expect(r.saida).toContain('dist/pt/index.html: script de outro endereço');
  });
});

describe('check:build na produção', () => {
  beforeEach(() => restaurar('producao'));

  it('passa com o build limpo', () => {
    const r = projeto.npmRun('check:build', PRODUCAO);
    expect(r.codigo, r.saida).toBe(CODIGO.limpo);
  });

  it('acusa um dist/ feito com outro SITE_URL', () => {
    const r = projeto.npmRun('check:build', { ...PRODUCAO, SITE_URL: 'https://outro.test' });
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/pt/index.html: ');
    expect(r.saida).toContain('SITE_URL');
  });

  it('acusa uma página sem o script da medição', () => {
    trocar('dist/en/index.html', 'https://static.cloudflareinsights.com/beacon.min.js', '/b.js');
    const r = projeto.npmRun('check:build', PRODUCAO);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/en/index.html: sem o script da medição');
  });

  it('acusa dois scripts da medição na mesma página', () => {
    const [script = ''] =
      /<script[^>]+beacon[^>]+><\/script>/.exec(ler('dist/pt/index.html')) ?? [];
    trocar('dist/pt/index.html', script, `${script}${script}`);
    const r = projeto.npmRun('check:build', PRODUCAO);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/pt/index.html: mais de um script da medição');
  });

  // A raiz só salta para o idioma do navegador (R-02): a visita conta uma vez, na página de
  // destino (R-10). As duas 404 contam como as outras páginas.
  it('acusa o script da medição na raiz', () => {
    const [script = ''] =
      /<script[^>]+beacon[^>]+><\/script>/.exec(ler('dist/pt/index.html')) ?? [];
    trocar('dist/index.html', '</body>', `${script}</body>`);
    const r = projeto.npmRun('check:build', PRODUCAO);
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('dist/index.html: script da medição na raiz');
  });

  it.each(['dist/404.html', 'dist/en/404.html'])(
    'acusa a página não encontrada %s sem o script da medição',
    (arquivo) => {
      trocar(arquivo, 'https://static.cloudflareinsights.com/beacon.min.js', '/b.js');
      const r = projeto.npmRun('check:build', PRODUCAO);
      expect(r.codigo, r.saida).toBe(CODIGO.achou);
      expect(r.saida).toContain(`${arquivo}: sem o script da medição`);
    },
  );

  it('acusa o script da medição com outro token', () => {
    const r = projeto.npmRun('check:build', { ...PRODUCAO, CF_ANALYTICS_TOKEN: 'outro-token' });
    expect(r.codigo, r.saida).toBe(CODIGO.achou);
    expect(r.saida).toContain('token');
  });
});

describe('conferirMedicao: a raiz pelo caminho relativo ao dist/', () => {
  const PAGINA_SEM = '<html><body><main>a</main></body></html>';
  const PAGINA_COM = `<html><body><main>a</main><script type="module" src="${SCRIPT_DA_MEDICAO}" data-cf-beacon='{"token":"t"}'></script></body></html>`;

  it.each(['index.html', './index.html'])('%s é a raiz: zero scripts passa', (arquivo) => {
    expect(conferirMedicao(PAGINA_SEM, 't', arquivo)).toEqual([]);
  });

  it('a raiz com o script é acusada', () => {
    expect(conferirMedicao(PAGINA_COM, 't', 'index.html')).toEqual([
      'script da medição na raiz, que só salta para o idioma do navegador',
    ]);
  });

  it.each([
    'pt/index.html',
    'en/index.html',
    '404.html',
    'en/404.html',
    '/index.html',
    'x/index.html',
  ])('%s não é a raiz: sem o script é acusada', (arquivo) => {
    expect(conferirMedicao(PAGINA_SEM, 't', arquivo)).toEqual(['sem o script da medição']);
  });

  it('uma página de idioma com um script passa', () => {
    expect(conferirMedicao(PAGINA_COM, 't', 'pt/index.html')).toEqual([]);
  });
});

describe('check:build: quando não dá para medir, falha', () => {
  beforeEach(() => restaurar('previa'));

  it.each([
    ['o dist/ não existe', 'dist', 'dist/'],
    ['falta uma página', 'dist/en/404.html', 'en/404.html'],
    ['falta o _headers', 'dist/_headers', '_headers'],
    ['falta o _redirects', 'dist/_redirects', '_redirects'],
    ['falta o robots.txt', 'dist/robots.txt', 'robots.txt'],
    ['falta o mapa do site', 'dist/sitemap.xml', 'sitemap.xml'],
    ['faltam os arquivos do navegador', 'dist/assets', 'JavaScript'],
  ])('porque %s', (_caso, arquivo, motivo) => {
    apagar(arquivo);
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain(motivo);
  });

  it('porque uma página está vazia', () => {
    projeto.escrever('dist/pt/index.html', '');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('pt/index.html');
  });

  it('porque nenhuma página diz qual é o endereço do site', () => {
    // O <head> traz o canônico, as versões, a prévia do link e os dados estruturados (R-07).
    for (const pagina of ['index', 'pt/index', 'en/index', '404', 'en/404']) {
      const html = ler(`dist/${pagina}.html`);
      projeto.escrever(`dist/${pagina}.html`, html.replace(/<head>.*<\/head>/s, '<head></head>'));
    }
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('SITE_URL');
  });

  it('porque uma página tem o <main> vazio', () => {
    projeto.escrever('dist/pt/index.html', '<h1>a</h1><main></main>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('pt/index.html');
  });

  it('porque um SVG não é um XML válido', () => {
    projeto.escrever('dist/a.svg', '<svg><path></svg>');
    const r = projeto.npmRun('check:build', PREVIA);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('dist/a.svg');
  });

  it('porque o AMBIENTE não veio', () => {
    const r = projeto.npmRun('check:build');
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('AMBIENTE não foi definido');
  });

  it('porque a ferramenta que lê o HTML não está instalada', () => {
    const falso = join(projeto.raiz, 'node_modules');
    renameSync(falso, `${falso}-fora`);
    const r = projeto.npmRun('check:build', PREVIA);
    renameSync(`${falso}-fora`, falso);
    expect(r.codigo, r.saida).toBe(CODIGO.naoMediu);
    expect(r.saida).toContain('jsdom');
  });
});

it('o verificador não deixa passar o código do site que o lint não vê', () => {
  projeto.escrever(
    'src/ilhas/Menu.tsx',
    'export function Menu() {\n  return <script>{"alert(1)"}</script>;\n}\n',
  );
  const build = projeto.npmRun('build', PREVIA);
  expect(build.codigo, build.saida).toBe(0);
  expect(globSync('dist/**/*.html', { cwd: projeto.raiz })).toHaveLength(5);

  const r = projeto.npmRun('check:build', PREVIA);
  expect(r.codigo, r.saida).toBe(CODIGO.achou);
  expect(r.saida).toContain('<script> em linha');
});
