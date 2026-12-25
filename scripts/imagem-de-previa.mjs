#!/usr/bin/env node
// Desenha a imagem de prévia do link (R-07), uma por idioma, com o conteúdo de conteudo/, e grava
// em public/midia/. O desenho é o de processo/telas/tela-previa-1200x630-*.png, montado com as
// peças, as fontes e os tokens do site em src/previa/desenhar.tsx. As imagens vão ao Git, e um
// teste falha quando o conteúdo muda e elas ficam para trás.
//
// Uso: npm run imagem-de-previa, depois de mudar o nome, o título, o nível ou o foco do topo.
// Precisa do Chromium dos testes de tela: npm run navegadores, uma vez por máquina.
// Código 0: gravou as duas. Código 1: não gravou nenhuma.
import { readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mensagem } from './apoio.mjs';
import { ALTURA, caminhoDaImagem, comTextos, gravarImagem, LARGURA } from './png-da-previa.mjs';

// Um domínio reservado (RFC 2606): a página só existe aqui dentro, e nada vai à rede.
const PAGINA = 'https://previa.test/';
const FOLHAS = [
  'src/estilos/tokens.css',
  'src/estilos/fontes.css',
  'src/pecas/PecaTela.css',
  'src/pecas/API.css',
  'src/estilos/imagem-de-previa.css',
];
const FONTE = /^\/fontes\/[a-z-]+\/\d+\.woff2$/;

/** @returns {Promise<Array<{ idioma: 'pt' | 'en', html: string, textos: string }>>} */
async function lerDesenhos() {
  const vite = await createServer({
    server: { middlewareMode: true, ws: false, watch: null },
    appType: 'custom',
    logLevel: 'error',
  });
  try {
    const { imagensParaDesenhar } = await vite.ssrLoadModule('/src/previa/desenhar.tsx');
    return await imagensParaDesenhar(process.cwd());
  } finally {
    await vite.close();
  }
}

/**
 * Responde à página com os arquivos do projeto. O que não está previsto fica sem resposta.
 * @param {import('@playwright/test').Route} rota
 * @param {string} html
 */
function responder(rota, html) {
  const { origin, pathname } = new URL(rota.request().url());
  if (`${origin}/` !== PAGINA) return rota.abort();
  if (pathname === '/') return rota.fulfill({ contentType: 'text/html', body: html });
  if (pathname === '/imagem.css') {
    const css = FOLHAS.map((folha) => readFileSync(folha, 'utf8')).join('\n');
    return rota.fulfill({ contentType: 'text/css', body: css });
  }
  return FONTE.test(pathname) ? rota.fulfill({ path: `public${pathname}` }) : rota.abort();
}

/**
 * @param {import('@playwright/test').Browser} navegador
 * @param {string} html
 */
async function fotografar(navegador, html) {
  const pagina = await navegador.newPage({ viewport: { width: LARGURA, height: ALTURA } });
  await pagina.route('**/*', (rota) => responder(rota, html));
  await pagina.goto(PAGINA);

  // Toda fonte do site está em uso na imagem, e a que falta seria trocada por outra sem aviso.
  // Uma fonte nova, que a imagem não use, também para aqui: tire-a desta conferência.
  const semFonte = await pagina.locator('html').evaluate(async ({ ownerDocument }) => {
    await ownerDocument.fonts.ready;
    return [...ownerDocument.fonts]
      .filter(({ status }) => status !== 'loaded')
      .map(({ family, weight }) => `${family} ${weight}`);
  });
  if (semFonte.length > 0)
    throw new Error(
      `fonte que não carregou, ou que a imagem não usa: ${semFonte.join(', ')}. ` +
        'A imagem ainda tem o desenho antigo do site, e o novo vem na issue #202: até lá, ' +
        'este comando não grava nada.',
    );

  // Cada texto diz até onde pode ir, em data-ate: um conteúdo comprido não passa por cima da peça.
  const compridos = await pagina
    .locator('[data-ate]')
    .evaluateAll((textos) =>
      textos
        .filter((texto) => texto.getBoundingClientRect().right > Number(texto.dataset.ate))
        .map((texto) => texto.textContent),
    );
  if (compridos.length > 0) throw new Error(`não cabe na imagem: ${compridos.join(' / ')}`);
  return pagina.screenshot();
}

try {
  const desenhos = await lerDesenhos();
  const navegador = await chromium.launch();
  try {
    const imagens = [];
    for (const { idioma, html, textos } of desenhos)
      imagens.push({ idioma, png: comTextos(await fotografar(navegador, html), textos) });

    for (const { idioma, png } of imagens) {
      gravarImagem(process.cwd(), idioma, png);
      console.log(`${caminhoDaImagem(idioma)}: ${Math.ceil(png.length / 1024)} KB.`);
    }
  } finally {
    await navegador.close();
  }
} catch (erro) {
  console.error(`Imagem de prévia: ${mensagem(erro)}`);
  process.exitCode = 1;
}
