// O que se escreve na imagem de prévia (R-07) e a trava da produção, que não deixa sair a imagem
// de outro conteúdo, como a do conteúdo de exemplo.
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { caminhoDoOlho } from '../bots/olhos';
import { gerarPaginas } from '../gerar';
import { imagensParaDesenhar } from './desenhar';
import { descricaoDoSite, textosDaImagem, tituloDoSite } from './textos';

const FIXTURES = 'tests/fixtures/conteudo';
const TOPO = {
  nome: 'Pessoa Fictícia',
  titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
  nivel: { pt: 'júnior', en: 'junior' },
  tecnologias: ['Java', 'React'],
  modalidade: { pt: 'remoto', en: 'remote' },
  frase: { pt: 'Frase.', en: 'Sentence.' },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
};
const TEXTOS_PT = [
  'Pessoa Fictícia',
  'Full Stack Developer',
  'Júnior · Java e React · remoto ou híbrido',
];
const TEXTOS_EN = [
  'Pessoa Fictícia',
  'Full Stack Developer',
  'Junior · Java and React · remote or hybrid',
];

describe('os textos da imagem', () => {
  it('são o nome, o título e a linha com nível, tecnologias e modalidade, como no desenho', () => {
    expect(textosDaImagem(TOPO, 'pt')).toEqual([
      'Pessoa Fictícia',
      'Full Stack Developer',
      'Júnior · Java e React · remoto',
    ]);
    expect(textosDaImagem(TOPO, 'en')[2]).toBe('Junior · Java and React · remote');
  });

  it.each([
    [['Java'], 'Júnior · Java · remoto', 'Junior · Java · remote'],
    [
      ['Java', 'Spring', 'React'],
      'Júnior · Java, Spring e React · remoto',
      'Junior · Java, Spring, and React · remote',
    ],
  ])('com %j, a linha as junta como numa frase', (tecnologias, pt, en) => {
    expect(textosDaImagem({ ...TOPO, tecnologias }, 'pt')[2]).toBe(pt);
    expect(textosDaImagem({ ...TOPO, tecnologias }, 'en')[2]).toBe(en);
  });

  it('sem tecnologias no conteúdo, a linha fica com o nível e a modalidade', () => {
    expect(textosDaImagem({ ...TOPO, tecnologias: undefined }, 'pt')[2]).toBe('Júnior · remoto');
  });
});

// Nas fixtures o título é igual nos dois idiomas, e a troca de um pelo outro não apareceria.
describe('o título de cada idioma', () => {
  const COM_TITULOS = { ...TOPO, titulo: { pt: 'Pessoa Desenvolvedora', en: 'Developer' } };

  it('está na página, na descrição e na imagem', () => {
    expect(tituloDoSite(COM_TITULOS, 'pt')).toBe('Pessoa Fictícia · Pessoa Desenvolvedora');
    expect(tituloDoSite(COM_TITULOS, 'en')).toBe('Pessoa Fictícia · Developer');
    expect(descricaoDoSite(COM_TITULOS, 'pt')).toBe(
      'Pessoa Desenvolvedora Frase. Júnior · Java e React · remoto.',
    );
    expect(descricaoDoSite(COM_TITULOS, 'en')).toBe(
      'Developer Sentence. Junior · Java and React · remote.',
    );
    expect(textosDaImagem(COM_TITULOS, 'pt')[1]).toBe('Pessoa Desenvolvedora');
    expect(textosDaImagem(COM_TITULOS, 'en')[1]).toBe('Developer');
  });
});

describe('o desenho', () => {
  it('escreve os textos de cada idioma, e os devolve para o arquivo', async () => {
    const imagens = await imagensParaDesenhar(process.cwd(), FIXTURES);

    expect(imagens.map(({ idioma, textos }) => [idioma, textos])).toEqual([
      ['pt', TEXTOS_PT.join('\n')],
      ['en', TEXTOS_EN.join('\n')],
    ]);
    const paginas = imagens.map(({ html }) => lerHtml(html));
    expect(paginas.map(({ documentElement }) => documentElement.lang)).toEqual(['pt-BR', 'en']);
    // O nome vai em duas linhas, em caixa alta pelo CSS: o primeiro nome e o resto.
    expect(
      paginas.map((pagina) =>
        [...pagina.querySelectorAll('text')].map((texto) => texto.textContent),
      ),
    ).toEqual([
      ['Pessoa', 'Fictícia', ...TEXTOS_PT.slice(1)],
      ['Pessoa', 'Fictícia', ...TEXTOS_EN.slice(1)],
    ]);
  });

  it('tem os três bots do desenho, que olham para o nome', async () => {
    const [imagem] = await imagensParaDesenhar(process.cwd(), FIXTURES);
    const bots = [...lerHtml(imagem?.html ?? '').querySelectorAll('svg[data-bot]')];
    const paraONome = { giro: -0.3, inclinacao: -0.1 };

    expect(bots.map((bot) => bot.getAttribute('class'))).toEqual([
      'bot bot-cor-designer',
      'bot bot-cor-builder',
      'bot bot-cor-revisao',
    ]);
    expect(
      bots.map((bot) => [...bot.querySelectorAll('path')].map((olho) => olho.getAttribute('d'))),
    ).toEqual(bots.map(() => [caminhoDoOlho(-1, paraONome), caminhoDoOlho(1, paraONome)]));
  });

  // O catálogo: "sem foto e sem endereço".
  it('não tem foto, link nem endereço de site', async () => {
    const imagens = await imagensParaDesenhar(process.cwd(), FIXTURES);

    for (const { html } of imagens) {
      expect(lerHtml(html).querySelectorAll('img, image, a, use')).toHaveLength(0);
      expect(html).not.toMatch(/https?:|\.com|@/);
    }
    expect(readFileSync('src/estilos/imagem-de-previa.css', 'utf8')).not.toContain('url(');
  });

  it('não escreve nada além dos textos dela', async () => {
    const imagens = await imagensParaDesenhar(process.cwd(), FIXTURES);

    expect(imagens.map(({ html }) => lerHtml(html).body.textContent)).toEqual([
      ['Pessoa', 'Fictícia', ...TEXTOS_PT.slice(1)].join(''),
      ['Pessoa', 'Fictícia', ...TEXTOS_EN.slice(1)].join(''),
    ]);
  });

  it('o título em inglês está marcado como inglês nas duas', async () => {
    const imagens = await imagensParaDesenhar(process.cwd(), FIXTURES);

    expect(
      imagens.map(({ html }) =>
        lerHtml(html).querySelector('.imagem-de-previa-titulo')?.getAttribute('lang'),
      ),
    ).toEqual(['en', 'en']);
  });

  it('com um problema no conteúdo, diz qual é', async () => {
    await expect(imagensParaDesenhar(process.cwd(), 'nao-existe')).rejects.toThrow('nao-existe');
  });
});

describe('trava da produção: só a imagem do conteúdo publicado', () => {
  const ARQUIVOS = { ilhas: '/assets/i.js', idioma: '/assets/d.js', estilos: '/assets/e.css' };
  const REAL = {
    ambiente: 'producao',
    siteUrl: 'https://portfolio.example.com',
    token: 'token-falso',
  } as const;
  const imagem = (idioma: string, textos: readonly string[]) => ({
    endereco: `/midia/previa-${idioma}.png`,
    largura: 1200,
    altura: 630,
    textos: textos.join('\n'),
  });
  const DE_EXEMPLO = imagem('en', ['Nome de Exemplo', ...TEXTOS_EN.slice(1)]);
  let raiz: string;

  beforeEach(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'imagem-')));
    cpSync(FIXTURES, join(raiz, 'conteudo'), { recursive: true });
    vi.spyOn(process, 'cwd').mockReturnValue(raiz);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(raiz, { recursive: true, force: true });
  });

  it('para com a imagem do conteúdo de exemplo, dizendo qual é e o que fazer', async () => {
    const imagens = { pt: imagem('pt', TEXTOS_PT), en: DE_EXEMPLO };

    await expect(gerarPaginas(REAL, { ...ARQUIVOS, imagens }, 'conteudo')).rejects.toThrow(
      'public/midia/previa-en.png não é do conteúdo publicado. Rode npm run imagem-de-previa',
    );
  });

  it.each([
    ['o nome', 'pt', ['Nome de Exemplo', ...TEXTOS_PT.slice(1)]],
    ['o título', 'pt', TEXTOS_PT.with(1, 'Outro título')],
    ['o nível', 'pt', TEXTOS_PT.with(2, 'Pleno · Java e React · remoto ou híbrido')],
    ['a modalidade', 'pt', TEXTOS_PT.with(2, 'Júnior · Java e React · presencial')],
    ['as tecnologias', 'en', TEXTOS_EN.with(2, 'Junior · Java · remote or hybrid')],
  ])('para quando só %s da imagem %s muda', async (_caso, idioma, textos) => {
    const certas = { pt: imagem('pt', TEXTOS_PT), en: imagem('en', TEXTOS_EN) };
    const imagens = { ...certas, [idioma]: imagem(idioma, textos) };

    await expect(gerarPaginas(REAL, { ...ARQUIVOS, imagens }, 'conteudo')).rejects.toThrow(
      `public/midia/previa-${idioma}.png não é do conteúdo publicado`,
    );
  });

  it('passa com as imagens do conteúdo', async () => {
    const imagens = { pt: imagem('pt', TEXTOS_PT), en: imagem('en', TEXTOS_EN) };

    const paginas = await gerarPaginas(REAL, { ...ARQUIVOS, imagens }, 'conteudo');

    expect(paginas.get('en/index.html')).toContain('/midia/previa-en.png');
  });

  it('a prévia não para, mesmo fora do domínio reservado', async () => {
    const site = { ambiente: 'previa', siteUrl: REAL.siteUrl, token: null } as const;

    await expect(
      gerarPaginas(site, { ...ARQUIVOS, imagens: { en: DE_EXEMPLO } }, 'conteudo'),
    ).resolves.toBeInstanceOf(Map);
  });

  // Os builds do CI usam as fixtures, e a imagem do repositório é a de conteudo/.
  it('a produção de teste, no domínio reservado, não para', async () => {
    const site = { ...REAL, siteUrl: 'https://portfolio.test' };

    await expect(
      gerarPaginas(site, { ...ARQUIVOS, imagens: { en: DE_EXEMPLO } }, 'conteudo'),
    ).resolves.toBeInstanceOf(Map);
  });
});
