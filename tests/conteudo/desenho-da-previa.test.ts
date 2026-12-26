// O desenho da imagem de prévia do link (R-07) no Chromium, com a letra do site: o nome que diminui
// até caber, os textos que não cabem, a letra que falta e o comando inteiro, que grava as duas
// imagens. O arquivo PNG em si é conferido em imagem-de-previa.test.ts, e o que se escreve na imagem,
// em src/previa/imagem.test.tsx.
import { cpSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser, type Page } from '@playwright/test';
import { afterAll, beforeAll, describe, expect, it, onTestFinished } from 'vitest';
import { abrirDesenho } from '../../scripts/desenho-da-previa.mjs';
import { lerImagensDaPrevia } from '../../scripts/png-da-previa.mjs';
import type { Site } from '../../src/conteudo/esquemas';
import { htmlDaImagem } from '../../src/previa/desenhar';
import { copiarProjeto } from '../apoio/projeto';

const TOPO = {
  nome: 'Ari Santos',
  titulo: { pt: 'Full Stack Developer', en: 'Full Stack Developer' },
  nivel: { pt: 'júnior', en: 'junior' },
  tecnologias: ['Java', 'React'],
  modalidade: { pt: 'remoto ou híbrido', en: 'remote or hybrid' },
  frase: { pt: 'Frase.', en: 'Sentence.' },
  foco: { pt: 'sistemas financeiros', en: 'financial systems' },
} satisfies Site['topo'];

let navegador: Browser;
beforeAll(async () => {
  navegador = await chromium.launch();
}, 20_000);
afterAll(() => navegador.close());

const abrir = (topo: Partial<Site['topo']>) =>
  abrirDesenho(navegador, htmlDaImagem({ ...TOPO, ...topo }, 'pt'));

/** O tamanho da letra e as pontas de um texto da imagem, em px. */
const medir = (pagina: Page, seletor: string) =>
  pagina.locator(seletor).evaluate((texto) => {
    const { left, right, top, bottom } = texto.getBoundingClientRect();
    const letra = Number.parseFloat(getComputedStyle(texto).fontSize);
    return { letra, left, right, top, bottom };
  });
const PRIMEIRO = '.imagem-de-previa-primeiro';
const RESTO = '.imagem-de-previa-resto';

describe('o nome na imagem', () => {
  it('um nome do tamanho do real fica com as medidas do desenho', async () => {
    const pagina = await abrir({ nome: 'Ari Santos' });

    expect((await medir(pagina, PRIMEIRO)).letra).toBe(318);
    expect((await medir(pagina, RESTO)).letra).toBe(262);
  });

  it('as linhas ficam na altura do desenho, uma embaixo da outra', async () => {
    const pagina = await abrir({});
    const alturas = await pagina
      .locator('.imagem-de-previa-textos text')
      .evaluateAll((textos) =>
        (textos as SVGTextElement[]).map((texto) => texto.getStartPositionOfChar(0).y),
      );

    expect(alturas).toEqual([290, 522, 580, 579]);
  });

  it('um nome curto não cresce além do desenho', async () => {
    const pagina = await abrir({ nome: 'Li Sá' });

    expect((await medir(pagina, PRIMEIRO)).letra).toBe(318);
    expect((await medir(pagina, RESTO)).letra).toBe(262);
  });

  it('cada linha comprida diminui até caber, sem chegar aos bots nem à borda', async () => {
    const pagina = await abrir({ nome: 'Wilhelmina Albuquerque dos Santos Ferreira' });
    const primeiro = await medir(pagina, PRIMEIRO);
    const resto = await medir(pagina, RESTO);
    const bots = await pagina
      .locator('svg[data-bot]')
      .evaluateAll((todos) => Math.min(...todos.map((bot) => bot.getBoundingClientRect().left)));

    expect(primeiro.letra).toBeLessThan(318);
    expect(primeiro.right).toBeLessThan(bots - 30);
    expect(resto.letra).toBeLessThan(262);
    expect(resto.right).toBeLessThanOrEqual(1141);
    // Diminuiu só o que precisava: cada linha ocupa o lugar dela inteiro.
    expect(primeiro.right).toBeGreaterThan(606);
    expect(resto.right).toBeGreaterThan(1139);
  });

  it('uma linha um pouco maior que o lugar dela diminui, em vez de parar o comando', async () => {
    const { left, right } = await medir(await abrir({}), PRIMEIRO);
    const html = htmlDaImagem(TOPO, 'pt');
    const apertado = html.replace('data-ate="608"', `data-ate="${left + (right - left) / 1.005}"`);
    expect(apertado).not.toBe(html);

    const pagina = await abrirDesenho(navegador, apertado);

    expect((await medir(pagina, PRIMEIRO)).letra).toBeCloseTo(318 / 1.005, 0);
  });

  it('a primeira linha comprida não diminui a segunda', async () => {
    const pagina = await abrir({ nome: 'Wilhelmina Sá' });

    expect((await medir(pagina, PRIMEIRO)).letra).toBeLessThan(318);
    expect((await medir(pagina, RESTO)).letra).toBe(262);
  });

  it('a segunda linha comprida não diminui a primeira', async () => {
    const pagina = await abrir({ nome: 'Ari Albuquerque dos Santos' });

    expect((await medir(pagina, PRIMEIRO)).letra).toBe(318);
    expect((await medir(pagina, RESTO)).letra).toBeLessThan(262);
  });

  it('o acento separado da letra e os espaços a mais não mudam o tamanho', async () => {
    const junto = await medir(await abrir({ nome: 'Ângela Conceição' }), RESTO);
    const separado = await medir(
      await abrir({ nome: ` Ângela  ${'Conceição'.normalize('NFD')} ` }),
      RESTO,
    );

    expect(separado.letra).toBeCloseTo(junto.letra, 1);
  });

  it('o espaço inseparável também separa o primeiro nome do resto', async () => {
    const pagina = await abrir({ nome: 'Ari\u00a0Santos' });

    expect(await pagina.locator(PRIMEIRO).textContent()).toBe('Ari');
    expect(await pagina.locator(RESTO).textContent()).toBe('Santos');
  });

  it('as duas linhas ficam em caixa alta', async () => {
    const pagina = await abrir({});
    const caixas = await pagina
      .locator('.imagem-de-previa-nome')
      .evaluateAll((linhas) => linhas.map((linha) => getComputedStyle(linha).textTransform));

    expect(caixas).toEqual(['uppercase', 'uppercase']);
  });

  it('uma letra que a fonte do site não tem também é medida, e a linha cabe', async () => {
    const pagina = await abrir({ nome: 'Ari Владимирович' });
    const resto = await medir(pagina, RESTO);

    expect(resto.letra).toBeLessThan(262);
    expect(resto.right).toBeLessThanOrEqual(1141);
  });

  it('um nome de uma palavra só não deixa uma linha vazia', async () => {
    const pagina = await abrir({ nome: 'Ivo' });

    expect(await pagina.locator(RESTO).count()).toBe(0);
  });
});

describe('os bots e as cores na imagem', () => {
  it('os três têm o tamanho do desenho, lado a lado, à direita do primeiro nome', async () => {
    const pagina = await abrir({});
    const lugares = await pagina.locator('svg[data-bot]').evaluateAll((bots) =>
      bots.map((bot) => {
        const { left, top, width, height } = bot.getBoundingClientRect();
        return [left, top, width, height].map(Math.round);
      }),
    );

    expect(lugares).toEqual([
      [640, 118, 150, 150],
      [812, 118, 150, 150],
      [984, 118, 150, 150],
    ]);
  });

  it('cada bot tem a cor dele, e os olhos se destacam do corpo', async () => {
    const pagina = await abrir({});
    const cores = await pagina
      .locator('svg[data-bot]')
      .evaluateAll((bots) =>
        bots.map((bot) =>
          [...bot.querySelectorAll('.bot-corpo, .bot-olho')].map(
            (parte) => getComputedStyle(parte).fill,
          ),
        ),
      );

    expect(new Set(cores.map(([corpo]) => corpo)).size).toBe(3);
    for (const [corpo, ...olhos] of cores) {
      expect(olhos).toHaveLength(2);
      expect(olhos).not.toContain(corpo);
    }
  });

  it('o nome tem o traço grosso do desenho, nas duas linhas', async () => {
    const pagina = await abrir({});
    const pesos = await pagina
      .locator(`${PRIMEIRO}, ${RESTO}`)
      .evaluateAll((linhas) => linhas.map((linha) => getComputedStyle(linha).fontWeight));

    expect(pesos).toEqual(['900', '900']);
  });

  it('nenhum texto tem a cor do fundo', async () => {
    const pagina = await abrir({});
    const fundo = await pagina
      .locator('body')
      .evaluate((corpo) => getComputedStyle(corpo).backgroundColor);
    const textos = await pagina
      .locator('text')
      .evaluateAll((todos) => todos.map((texto) => getComputedStyle(texto).fill));

    expect(fundo).toMatch(/^rgb\(/);
    expect(textos).toHaveLength(4);
    expect(textos).not.toContain(fundo);
  });
});

describe('o que não cabe para o comando', () => {
  const COMPRIDO = 'Pessoa Desenvolvedora de Sistemas Financeiros';

  it('um título comprido, dizendo qual é', async () => {
    await expect(abrir({ titulo: { pt: COMPRIDO, en: COMPRIDO } })).rejects.toThrow(
      `não cabe na imagem: ${COMPRIDO}`,
    );
  });

  it('uma linha comprida, dizendo qual é', async () => {
    await expect(
      abrir({ tecnologias: ['Java', 'Spring Boot', 'TypeScript', 'React', 'PostgreSQL'] }),
    ).rejects.toThrow('não cabe na imagem: Júnior · Java, Spring Boot, TypeScript');
  });

  it('o lugar do título acaba antes de começar o da linha', async () => {
    const pagina = await abrir({});
    const lugar = (seletor: string, ponta: 'data-de' | 'data-ate') =>
      pagina.locator(seletor).getAttribute(ponta).then(Number);

    const fimDoTitulo = await lugar('.imagem-de-previa-titulo', 'data-ate');

    expect(fimDoTitulo).toBeGreaterThan(60);
    expect(await lugar('.imagem-de-previa-vaga', 'data-de')).toBeGreaterThan(fimDoTitulo);
  });

  it('a letra do site que não chega, em vez de desenhar com outra', async () => {
    const semLetra = mkdtempSync(join(tmpdir(), 'sem-letra-'));
    onTestFinished(() => rmSync(semLetra, { recursive: true }));

    await expect(abrirDesenho(navegador, htmlDaImagem(TOPO, 'pt'), semLetra)).rejects.toThrow(
      'a letra do site não carregou: Figtree',
    );
  });
});

describe('npm run imagem-de-previa', () => {
  it('grava a imagem de cada idioma, na medida e com até 300 KB', () => {
    const projeto = copiarProjeto();
    onTestFinished(projeto.remover);
    cpSync('tests/fixtures/conteudo', join(projeto.raiz, 'conteudo'), { recursive: true });
    const velha = readFileSync(join(projeto.raiz, 'public/midia/previa-pt.png'));

    const { codigo, saida } = projeto.npmRun('imagem-de-previa');

    expect(saida).toMatch(/previa-pt\.png: \d+ KB\.\n.*previa-en\.png: \d+ KB\.\n$/);
    expect(codigo).toBe(0);
    // Quem lê confere a medida e o tamanho do arquivo, e recusa o que não serve.
    const imagens = lerImagensDaPrevia(projeto.raiz);
    expect(imagens.pt?.textos).toMatch(/^Pessoa Fictícia\n/);
    expect(imagens.en?.textos).toMatch(/remote or hybrid$/);
    expect(readFileSync(join(projeto.raiz, 'public/midia/previa-pt.png'))).not.toEqual(velha);
    // Só do desenho em diante: o campo de texto, que vem antes, já é diferente.
    const [pt, en] = ['pt', 'en'].map((idioma) => {
      const png = readFileSync(join(projeto.raiz, `public/midia/previa-${idioma}.png`));
      return png.subarray(png.indexOf('IDAT')).toString('base64');
    });
    expect(pt).not.toBe(en);
  });

  it('com um texto que não cabe só em inglês, sai com código 1 e não grava nenhuma', () => {
    const projeto = copiarProjeto();
    onTestFinished(projeto.remover);
    cpSync('tests/fixtures/conteudo', join(projeto.raiz, 'conteudo'), { recursive: true });
    const COMPRIDO = 'Developer of Financial Systems and Services';
    const site = readFileSync('tests/fixtures/conteudo/site.ts', 'utf8');
    const comprido = site.replace("en: 'Full Stack Developer'", `en: '${COMPRIDO}'`);
    expect(comprido).not.toBe(site);
    projeto.escrever('conteudo/site.ts', comprido);
    const imagens = () =>
      ['pt', 'en'].map((idioma) =>
        readFileSync(join(projeto.raiz, `public/midia/previa-${idioma}.png`)).toString('base64'),
      );
    const antes = imagens();

    const { codigo, saida } = projeto.npmRun('imagem-de-previa');

    expect(saida).toContain(`Imagem de prévia: não cabe na imagem: ${COMPRIDO}`);
    expect(codigo).toBe(1);
    expect(imagens()).toEqual(antes);
  });
});
