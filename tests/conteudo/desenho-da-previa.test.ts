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
});
afterAll(() => navegador.close());

const abrir = (topo: Partial<Site['topo']>) =>
  abrirDesenho(navegador, htmlDaImagem({ ...TOPO, ...topo }, 'pt'));

/** O tamanho da letra e as pontas de um texto da imagem, em px. */
const medir = (pagina: Page, seletor: string) =>
  pagina.locator(seletor).evaluate((texto) => {
    const { left, right } = texto.getBoundingClientRect();
    return { letra: Number.parseFloat(getComputedStyle(texto).fontSize), left, right };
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

  it('uma linha comprida não diminui a outra', async () => {
    const pagina = await abrir({ nome: 'Wilhelmina Sá' });

    expect((await medir(pagina, PRIMEIRO)).letra).toBeLessThan(318);
    expect((await medir(pagina, RESTO)).letra).toBe(262);
  });

  it('o acento e o espaço, escritos de outro jeito, não mudam o tamanho', async () => {
    const junto = await medir(await abrir({ nome: 'Ângela Conceição' }), RESTO);
    const separado = await medir(
      await abrir({ nome: ` Ângela\u00a0 ${'Conceição'.normalize('NFD')} ` }),
      RESTO,
    );

    expect(separado.letra).toBeCloseTo(junto.letra, 1);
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
  });
});
