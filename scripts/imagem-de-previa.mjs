#!/usr/bin/env node
// Desenha a imagem de prévia do link (R-07), uma por idioma, com o conteúdo de conteudo/, e grava
// em public/midia/. O desenho é o de processo/telas/13-previa-*-1200x630.png, montado com o bot, a
// letra e os tokens do site em src/previa/desenhar.tsx. As imagens vão ao Git, e um teste falha
// quando o conteúdo muda e elas ficam para trás.
//
// Uso: npm run imagem-de-previa, depois de mudar o nome, o título, o nível, as tecnologias ou a
// modalidade do topo.
// Precisa do Chromium dos testes de tela: npm run navegadores, uma vez por máquina.
// Código 0: gravou as duas. Código 1: falhou. As imagens só são gravadas depois que as duas ficam
// prontas; se a própria gravação falhar, o Git tem as anteriores.
import { chromium } from '@playwright/test';
import { createServer } from 'vite';
import { mensagem } from './apoio.mjs';
import { abrirDesenho } from './desenho-da-previa.mjs';
import { caminhoDaImagem, comTextos, gravarImagem } from './png-da-previa.mjs';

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

try {
  const desenhos = await lerDesenhos();
  const navegador = await chromium.launch();
  try {
    const imagens = [];
    for (const { idioma, html, textos } of desenhos) {
      const pagina = await abrirDesenho(navegador, html);
      imagens.push({ idioma, png: comTextos(await pagina.screenshot(), textos) });
    }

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
