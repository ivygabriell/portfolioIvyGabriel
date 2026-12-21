import { Suspense } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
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

  it('deixa o lugar da ilha vazio, porque ela só aparece depois de carregar', async () => {
    const pagina = await abrir('pt/index.html', PREVIA);
    expect(pagina.querySelector('[data-ilha="prova"]')?.childNodes).toHaveLength(0);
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
