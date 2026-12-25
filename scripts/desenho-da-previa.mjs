// Abre o desenho da imagem de prévia (R-07) no Chromium, com os tokens, a letra e o bot do site, e
// confere se cada texto cabe na largura dele. Quem grava a foto é o scripts/imagem-de-previa.mjs. O
// HTML vem de src/previa/desenhar.tsx.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ALTURA, LARGURA } from './png-da-previa.mjs';

// Um domínio reservado (RFC 2606): a página só existe aqui dentro, e nada vai à rede.
const PAGINA = 'https://previa.test/';
const FOLHAS = [
  'src/estilos/tokens.css',
  'src/estilos/fontes.css',
  'src/bots/Bot.css',
  'src/estilos/imagem-de-previa.css',
];
const LETRA = '/fontes/figtree/300-900.woff2';

/**
 * Responde à página com os arquivos do projeto. O que não está previsto fica sem resposta.
 * @param {import('@playwright/test').Route} rota
 * @param {string} html
 * @param {string} publico
 */
function responder(rota, html, publico) {
  const endereco = rota.request().url();
  if (endereco === PAGINA) return rota.fulfill({ contentType: 'text/html', body: html });
  if (endereco === `${PAGINA}imagem.css`) {
    const css = FOLHAS.map((folha) => readFileSync(folha, 'utf8')).join('\n');
    return rota.fulfill({ contentType: 'text/css', body: css });
  }
  if (endereco === new URL(LETRA, PAGINA).href)
    return rota.fulfill({ path: join(publico, LETRA) }).catch(() => rota.abort());
  return rota.abort();
}

/**
 * A página com o desenho pronto para a foto. Falha se a letra do site não carregar ou se um texto
 * não couber na largura dele.
 * @param {import('@playwright/test').Browser} navegador
 * @param {string} html
 * @param {string} publico a pasta de onde sai a letra
 */
export async function abrirDesenho(navegador, html, publico = 'public') {
  const pagina = await navegador.newPage({ viewport: { width: LARGURA, height: ALTURA } });
  await pagina.route('**/*', (rota) => responder(rota, html, publico));
  await pagina.goto(PAGINA);

  // Sem esta conferência, um arquivo de letra que falta seria trocado por outra letra sem aviso.
  const semLetra = await pagina.locator('html').evaluate(async ({ ownerDocument }) => {
    await ownerDocument.fonts.ready;
    return [...ownerDocument.fonts]
      .filter(({ status }) => status !== 'loaded')
      .map(({ family }) => family);
  });
  if (semLetra.length > 0) throw new Error(`a letra do site não carregou: ${semLetra.join(', ')}`);

  // As duas linhas do nome diminuem até caber. A largura cresce junto com a letra: uma conta basta.
  await pagina.locator('[data-encolhe]').evaluateAll((linhas) => {
    for (const linha of /** @type {SVGTextElement[]} */ (linhas)) {
      const lugar = Number(linha.dataset.ate) - Number(linha.dataset.de);
      const largura = linha.getBoundingClientRect().width;
      const letra = Number.parseFloat(getComputedStyle(linha).fontSize);
      if (largura > lugar) linha.style.fontSize = `${(letra * lugar) / largura}px`;
    }
  });

  // Um px de folga, para o arredondamento da letra que encolheu.
  const compridos = await pagina.locator('[data-ate]').evaluateAll((textos) =>
    /** @type {SVGTextElement[]} */ (textos)
      .filter((texto) => {
        const { left, right } = texto.getBoundingClientRect();
        return left < Number(texto.dataset.de) - 1 || right > Number(texto.dataset.ate) + 1;
      })
      .map((texto) => texto.textContent),
  );
  if (compridos.length > 0) throw new Error(`não cabe na imagem: ${compridos.join(' / ')}`);
  return pagina;
}
