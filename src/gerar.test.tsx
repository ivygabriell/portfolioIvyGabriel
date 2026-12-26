import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Suspense } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../scripts/ler-html.mjs';
import { gerarPaginas } from './gerar';

const ARQUIVOS = {
  ilhas: '/assets/ilhas-abc.js',
  idioma: '/assets/idioma-abc.js',
  estilos: '/assets/estilos-abc.css',
};
const PREVIA = { ambiente: 'previa', siteUrl: 'https://previa.test', token: null } as const;
const PRODUCAO = {
  ambiente: 'producao',
  siteUrl: 'https://portfolio.test',
  token: 'token-falso',
} as const;
// O conteúdo limpo: o de conteudo/ é de exemplo, e a produção o recusa.
const FIXTURES = 'tests/fixtures/conteudo';

async function abrir(arquivo: string, site: typeof PREVIA | typeof PRODUCAO): Promise<Document> {
  const html = (await gerarPaginas(site, ARQUIVOS, FIXTURES)).get(arquivo);
  if (html === undefined) throw new Error(`O gerador não fez o ${arquivo}.`);
  return lerHtml(html);
}

describe('páginas geradas', () => {
  it('gera a raiz, o início e a página não encontrada de cada idioma', async () => {
    const paginas = await gerarPaginas(PREVIA, ARQUIVOS, FIXTURES);
    expect([...paginas.keys()]).toEqual([
      'index.html',
      'pt/index.html',
      'en/index.html',
      '404.html',
      'en/404.html',
    ]);
  });

  // Um idioma com o PDF e o outro sem (R-12): o botão some só no que não tem.
  it('o currículo só aparece na página do idioma que tem o PDF', async () => {
    const arquivos = { ...ARQUIVOS, curriculos: { en: '/curriculo/en.pdf' } };

    const paginas = await gerarPaginas(PREVIA, arquivos, FIXTURES);

    expect(paginas.get('en/index.html')?.match(/href="\/curriculo\/en\.pdf"/g)).toHaveLength(2);
    expect(paginas.get('en/index.html')).toContain('download="pessoa-ficticia-resume-en"');
    for (const arquivo of ['index.html', 'pt/index.html', '404.html', 'en/404.html'])
      expect(paginas.get(arquivo), arquivo).not.toContain('/curriculo/');
  });

  it('gera um documento HTML inteiro', async () => {
    const html = (await gerarPaginas(PREVIA, ARQUIVOS, FIXTURES)).get('pt/index.html');
    expect(html).toMatch(/^<!DOCTYPE html><html lang="pt-BR">.*<\/html>$/s);
  });

  it.each([
    ['index.html', 'pt-BR'],
    ['pt/index.html', 'pt-BR'],
    ['en/index.html', 'en'],
    ['404.html', 'pt-BR'],
    ['en/404.html', 'en'],
  ])('marca o idioma de %s como %s', async (arquivo, idioma) => {
    const pagina = await abrir(arquivo, PREVIA);
    expect(pagina.documentElement.lang).toBe(idioma);
  });

  it('carrega a folha de estilo e o script das ilhas pelos nomes com hash', async () => {
    const pagina = await abrir('pt/index.html', PREVIA);
    expect(pagina.querySelector('link[rel="stylesheet"]')?.getAttribute('href')).toBe(
      '/assets/estilos-abc.css',
    );
    expect(pagina.querySelector('script[type="module"]')?.getAttribute('src')).toBe(
      '/assets/ilhas-abc.js',
    );
  });

  it('o lugar do menu já traz os links, e o botão só vem com a ilha', async () => {
    const lugar = (await abrir('pt/index.html', PREVIA)).querySelector('[data-ilha="menu"]');
    expect(lugar?.querySelectorAll('li a')).toHaveLength(5);
    expect(lugar?.querySelector('button')).toBeNull();
  });
});

describe('dados estruturados', () => {
  it('traz um bloco ld+json com o endereço do site', async () => {
    const pagina = await abrir('en/index.html', PRODUCAO);
    const bloco = pagina.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(bloco?.textContent ?? '')).toMatchObject({ url: 'https://portfolio.test' });
  });
});

describe('script da medição', () => {
  it('não existe na prévia', async () => {
    const html = (await gerarPaginas(PREVIA, ARQUIVOS, FIXTURES)).get('pt/index.html');
    expect(html).not.toContain('cloudflareinsights');
  });

  it('existe na produção, com o token e na forma da documentação da Cloudflare', async () => {
    const pagina = await abrir('pt/index.html', PRODUCAO);
    const script = pagina.querySelector(
      'script[src="https://static.cloudflareinsights.com/beacon.min.js"]',
    );
    expect(script?.getAttribute('type')).toBe('module');
    expect(JSON.parse(script?.getAttribute('data-cf-beacon') ?? '')).toEqual({
      token: 'token-falso',
    });
  });
});

describe('script da medição por página (R-10)', () => {
  it('a raiz da produção não o traz: ela só salta, e a visita conta na página do idioma', async () => {
    const html = (await gerarPaginas(PRODUCAO, ARQUIVOS, FIXTURES)).get('index.html');

    expect(html).not.toContain('cloudflareinsights');
  });

  it.each(['pt/index.html', 'en/index.html', '404.html', 'en/404.html'])(
    '%s da produção traz um',
    async (arquivo) => {
      const pagina = await abrir(arquivo, PRODUCAO);

      expect(
        pagina.querySelectorAll(
          'script[src="https://static.cloudflareinsights.com/beacon.min.js"]',
        ),
      ).toHaveLength(1);
    },
  );
});

describe('erro numa parte da página', () => {
  afterEach(() => {
    vi.doUnmock('./paginas/ScriptDaMedicao');
    vi.resetModules();
  });

  it('falha, em vez de gerar a página com o "carregando" no lugar', async () => {
    function Quebrado(): never {
      throw new Error('quebrou dentro do Suspense');
    }
    vi.resetModules();
    vi.doMock('./paginas/ScriptDaMedicao', () => ({
      ScriptDaMedicao: () => (
        <Suspense fallback={<p>carregando</p>}>
          <Quebrado />
        </Suspense>
      ),
    }));
    const { gerarPaginas: gerarComErro } = await import('./gerar');

    await expect(gerarComErro(PRODUCAO, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'pt/index.html: quebrou dentro do Suspense',
    );
  });
});

describe('conteúdo', () => {
  it('a prévia aceita o conteúdo de exemplo de conteudo/', async () => {
    const paginas = await gerarPaginas(PREVIA, ARQUIVOS, 'conteudo');

    expect(paginas.size).toBe(5);
  });

  it('a produção recusa o conteúdo de exemplo, citando o arquivo e o campo', async () => {
    await expect(gerarPaginas(PRODUCAO, ARQUIVOS, 'conteudo')).rejects.toThrow(
      'conteudo/site.ts: exemplo: conteúdo de exemplo não vai para a produção',
    );
  });

  it('a produção aceita o conteúdo limpo', async () => {
    const paginas = await gerarPaginas(PRODUCAO, ARQUIVOS, FIXTURES);

    expect(paginas.size).toBe(5);
  });

  it('a pasta CONTEUDO fora do repositório falha', async () => {
    await expect(gerarPaginas(PREVIA, ARQUIVOS, '../fora')).rejects.toThrow(
      'CONTEUDO precisa ser uma pasta dentro do repositório',
    );
  });
});

describe('site sem projetos (R-01)', () => {
  let raiz: string;

  beforeEach(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'sem-projetos-')));
    cpSync(FIXTURES, join(raiz, 'conteudo'), { recursive: true });
    rmSync(join(raiz, 'conteudo/projetos'), { recursive: true });
    mkdirSync(join(raiz, 'conteudo/projetos'));
    // Sem os projetos, o Ecossistema das fixtures apontaria para o que não existe.
    const site = join(raiz, 'conteudo/site.ts');
    const texto = readFileSync(site, 'utf8');
    const semEcossistema = texto.replace(/^ {2}ecossistema: \{$[\s\S]*?^ {2}\},$/m, '');
    if (semEcossistema === texto) throw new Error('as fixtures não têm o ecossistema');
    writeFileSync(site, semEcossistema);
    vi.spyOn(process, 'cwd').mockReturnValue(raiz);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(raiz, { recursive: true, force: true });
  });

  it('nenhuma página aponta para a seção que não existe', async () => {
    const paginas = await gerarPaginas(PREVIA, ARQUIVOS, 'conteudo');

    const comLink = [...paginas].filter(([, html]) => html.includes('#projetos'));
    expect(comLink.map(([arquivo]) => arquivo)).toEqual([]);
  });

  it('com um projeto só, o início e a não encontrada dos dois idiomas apontam', async () => {
    const umProjeto = 'projetos/projeto-ficticio.ts';
    cpSync(join(FIXTURES, umProjeto), join(raiz, 'conteudo', umProjeto));

    const paginas = await gerarPaginas(PREVIA, ARQUIVOS, 'conteudo');

    const comLink = [...paginas].filter(([, html]) => html.includes('#projetos'));
    expect(comLink.map(([arquivo]) => arquivo)).toEqual([
      'pt/index.html',
      'en/index.html',
      '404.html',
      'en/404.html',
    ]);
  });
});

describe('a foto do retrato (R-01)', () => {
  let raiz: string;
  const porAFoto = (texto: string) =>
    writeFileSync(join(raiz, 'public/midia/retrato.webp'), texto, 'latin1');
  const WEBP = 'RIFF\0\0\0\0WEBP';
  // O mesmo HTML que o tests/tela/topo.spec.ts põe na página que o navegador abre: se a Cena.tsx o
  // mudar, este teste falha, e os dois não ficam diferentes.
  const NO_HTML = JSON.parse(readFileSync('tests/tela/foto-do-retrato.json', 'utf8')) as {
    pedidoAntecipado: string;
    foto: string;
  };

  beforeEach(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'retrato-')));
    cpSync(FIXTURES, join(raiz, 'conteudo'), { recursive: true });
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    mkdirSync(join(raiz, 'public/midia'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(raiz);
    vi.stubEnv('CONTEUDO', undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(raiz, { recursive: true, force: true });
  });

  it.each([
    ['prévia', 'ausente', PREVIA, undefined],
    ['prévia', 'vazia', PREVIA, ''],
    ['prévia', 'conteudo', PREVIA, 'conteudo'],
    ['prévia', 'conteudo/', PREVIA, 'conteudo/'],
    ['produção', 'ausente', PRODUCAO, undefined],
  ])('na %s, com a CONTEUDO %s, ela está na página', async (_ambiente, _caso, site, pasta) => {
    porAFoto(WEBP);

    const html = (await gerarPaginas(site, ARQUIVOS, pasta)).get('pt/index.html');

    expect(html).toContain(NO_HTML.foto);
    expect(html).toContain(NO_HTML.pedidoAntecipado);
  });

  it('sem o arquivo, a página não a pede e fica com o marcador', async () => {
    const html = (await gerarPaginas(PREVIA, ARQUIVOS)).get('pt/index.html');

    expect(html).toContain('class="topo-avatar"');
    expect(html).not.toContain('/midia/retrato.webp');
  });

  it('com as fixtures, um arquivo que não serve também para o build', async () => {
    porAFoto('não é uma imagem');

    await expect(gerarPaginas(PREVIA, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'public/midia/retrato.webp: não é uma imagem WebP',
    );
  });
});

// A trava da produção (#116): uma CONTEUDO esquecida nas variáveis da hospedagem não publica o
// conteúdo falso. Vale na produção com um SITE_URL real, isto é, fora do domínio .test, que é
// reservado (RFC 6761) e só os builds do CI usam. Os endereços daqui são de example.com,
// também reservado, no papel do endereço real.
describe('trava da produção: só a pasta conteudo/', () => {
  const REAL = { ...PRODUCAO, siteUrl: 'https://portfolio.example.com' } as const;
  let raiz: string;

  beforeEach(() => {
    // Uma cópia do projeto só com o conteúdo limpo em conteudo/: assim a produção real passa.
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'trava-')));
    cpSync(FIXTURES, join(raiz, 'conteudo'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(raiz);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    rmSync(raiz, { recursive: true, force: true });
  });

  it('a produção real com a CONTEUDO das fixtures para, dizendo a variável e o que fazer', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });

    await expect(gerarPaginas(REAL, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção de https://portfolio.example.com: ela só lê a pasta conteudo/. Apague a variável CONTEUDO do build da produção, ou deixe-a vazia.',
    );
  });

  it('a produção real com a CONTEUDO das fixtures e a barra no fim também para', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });

    await expect(gerarPaginas(REAL, ARQUIVOS, `${FIXTURES}/`)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo/" não vale na produção',
    );
  });

  it('a produção real com outra pasta qualquer também para', async () => {
    mkdirSync(join(raiz, 'outra'));

    await expect(gerarPaginas(REAL, ARQUIVOS, 'outra')).rejects.toThrow(
      'CONTEUDO="outra" não vale na produção',
    );
  });

  it('a produção real com ./conteudo para, porque o caminho não é normalizado', async () => {
    await expect(gerarPaginas(REAL, ARQUIVOS, './conteudo')).rejects.toThrow(
      'CONTEUDO="./conteudo" não vale na produção',
    );
  });

  it('a produção real com a CONTEUDO das fixtures nas variáveis do build também para', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    vi.stubEnv('CONTEUDO', FIXTURES);

    await expect(gerarPaginas(REAL, ARQUIVOS)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção',
    );
  });

  it('a produção real sem a variável CONTEUDO passa', async () => {
    vi.stubEnv('CONTEUDO', undefined);

    const paginas = await gerarPaginas(REAL, ARQUIVOS);

    expect(paginas.size).toBe(5);
  });

  it('a produção real com a CONTEUDO vazia passa', async () => {
    const paginas = await gerarPaginas(REAL, ARQUIVOS, '');

    expect(paginas.size).toBe(5);
  });

  it('a produção real com CONTEUDO=conteudo passa', async () => {
    const paginas = await gerarPaginas(REAL, ARQUIVOS, 'conteudo');

    expect(paginas.size).toBe(5);
  });

  it('a produção real com CONTEUDO=conteudo/ passa', async () => {
    const paginas = await gerarPaginas(REAL, ARQUIVOS, 'conteudo/');

    expect(paginas.size).toBe(5);
  });

  // Pelo build, o lerSiteUrl recusa as maiúsculas antes; aqui vale para quem chama o gerador.
  it('o .test em maiúsculas também é o domínio reservado', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'https://Portfolio.TEST' } as const;

    const paginas = await gerarPaginas(site, ARQUIVOS, FIXTURES);

    expect(paginas.size).toBe(5);
  });

  it('um .test no meio do endereço não engana a trava', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'https://portfolio.test.example.com' } as const;

    await expect(gerarPaginas(site, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção de https://portfolio.test.example.com',
    );
  });

  it('um .test com o ponto no fim é recusado por cautela', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'https://example.com.test.' } as const;

    await expect(gerarPaginas(site, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção de https://example.com.test.',
    );
  });

  it('um .test no caminho, e não no host, não engana a trava', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'https://portfolio.example.com/a.test' } as const;

    await expect(gerarPaginas(site, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção',
    );
  });

  // Pelo build, o lerSiteUrl recusa antes; aqui vale para quem chama o gerador.
  it('um SITE_URL que não é endereço falha fechado', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'portfolio.test' } as const;

    await expect(gerarPaginas(site, ARQUIVOS, FIXTURES)).rejects.toThrow('Invalid URL');
  });

  it('um nome que só termina em "test", sem o ponto, não engana a trava', async () => {
    cpSync(FIXTURES, join(raiz, FIXTURES), { recursive: true });
    const site = { ...PRODUCAO, siteUrl: 'https://portfoliotest' } as const;

    await expect(gerarPaginas(site, ARQUIVOS, FIXTURES)).rejects.toThrow(
      'CONTEUDO="tests/fixtures/conteudo" não vale na produção de https://portfoliotest',
    );
  });
});

// Os controles do que a trava deixa como estava, no repositório de verdade: lá, conteudo/ é o
// exemplo, e só as fixtures trazem a "Pessoa Fictícia". Assim o teste prova qual pasta foi lida.
describe('trava da produção: o que continua igual', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('a produção do CI, num endereço .test, lê as fixtures', async () => {
    const pagina = await abrir('pt/index.html', PRODUCAO);

    expect(pagina.title).toContain('Pessoa Fictícia');
  });

  it('a produção do CI, com a CONTEUDO nas variáveis do build, lê as fixtures', async () => {
    vi.stubEnv('CONTEUDO', FIXTURES);

    const html = (await gerarPaginas(PRODUCAO, ARQUIVOS)).get('pt/index.html');

    expect(html).toContain('Pessoa Fictícia');
  });

  it('a prévia num endereço real continua lendo as fixtures', async () => {
    const site = { ...PREVIA, siteUrl: 'https://portfolio.example.com' } as const;

    const html = (await gerarPaginas(site, ARQUIVOS, FIXTURES)).get('pt/index.html');

    expect(html).toContain('Pessoa Fictícia');
  });
});
