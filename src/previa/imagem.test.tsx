// O que se escreve na imagem de prévia (R-07) e a trava da produção, que não deixa sair a imagem
// de outro conteúdo, como a do conteúdo de exemplo.
import { cpSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { lerHtml } from '../../scripts/ler-html.mjs';
import { gerarPaginas } from '../gerar';
import { imagensParaDesenhar } from './desenhar';
import { textosDaImagem } from './textos';

const FIXTURES = 'tests/fixtures/conteudo';
const TOPO = {
  nome: 'Pessoa Fictícia',
  titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
  nivel: { pt: 'júnior · Java e React', en: 'junior · Java and React' },
  modalidade: { pt: 'remoto', en: 'remote' },
  frase: { pt: 'Frase.', en: 'Sentence.' },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
};
const TEXTOS_PT = [
  'Pessoa Fictícia',
  'Full Stack Developer',
  'Júnior · foco em sistemas financeiros',
  'ivygabriel.com',
];
const TEXTOS_EN = [
  'Pessoa Fictícia',
  'Full Stack Developer',
  'Junior · focused on financial systems',
  'ivygabriel.com',
];

describe('os textos da imagem', () => {
  it('são o nome, o título, a linha do nicho e o domínio, como no desenho', () => {
    expect(textosDaImagem(TOPO, 'pt')).toEqual([
      'Pessoa Fictícia',
      'Full Stack Developer',
      'Júnior · Java e React · foco em sistemas financeiros',
      'ivygabriel.com',
    ]);
    expect(textosDaImagem(TOPO, 'en')[2]).toBe(
      'Junior · Java and React · focused on financial systems',
    );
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
    expect(
      paginas.map((pagina) =>
        [...pagina.querySelectorAll('[data-ate]')].map((texto) => texto.textContent),
      ),
    ).toEqual([TEXTOS_PT, TEXTOS_EN]);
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

  it('passa com as imagens do conteúdo', async () => {
    const imagens = { pt: imagem('pt', TEXTOS_PT), en: imagem('en', TEXTOS_EN) };

    const paginas = await gerarPaginas(REAL, { ...ARQUIVOS, imagens }, 'conteudo');

    expect(paginas.get('en/index.html')).toContain('/midia/previa-en.png');
  });

  // Os builds do CI usam as fixtures, e a imagem do repositório é a de conteudo/.
  it('a produção de teste, no domínio reservado, não para', async () => {
    const site = { ...REAL, siteUrl: 'https://portfolio.test' };

    await expect(
      gerarPaginas(site, { ...ARQUIVOS, imagens: { en: DE_EXEMPLO } }, 'conteudo'),
    ).resolves.toBeInstanceOf(Map);
  });
});
