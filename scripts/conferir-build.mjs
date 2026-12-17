#!/usr/bin/env node
// Confere o dist/ de um build com as regras do CONSTRAINTS.md. Este arquivo só lê os
// arquivos e junta os achados; cada regra está no seu conferir-<regra>.mjs. Mudar um deles
// para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: npm run check:build, com as mesmas variáveis do build que gerou o dist/.
// Código 0: nada achado. Código 1: achou. Código 2: não deu para medir (variável errada,
// dist/ vazio, página ou arquivo faltando, jsdom ausente).
import { existsSync, globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { lerAmbiente } from './ambiente.mjs';
import { mensagem } from './apoio.mjs';
import { conferirCabecalhos } from './conferir-cabecalhos.mjs';
import { acharEmbutidos, acharEmLinha } from './conferir-em-linha.mjs';
import { conferirScripts } from './conferir-medicao.mjs';
import { conferirRedirecionamentos } from './conferir-redirecionamentos.mjs';
import { lerHtml } from './ler-html.mjs';

const SAIDA = 'dist';
// Sem uma destas páginas, a conferência não mediu o site inteiro.
const PAGINAS = ['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'];
const BINARIOS = /\.(?:png|jpe?g|webp|avif|gif|ico|woff2?|mp4|webm|pdf)$/i;

/** @param {string} arquivo */
function ler(arquivo) {
  const caminho = join(SAIDA, arquivo);
  if (!existsSync(caminho)) throw new Error(`falta o ${caminho}; rode o npm run build antes.`);
  return readFileSync(caminho, 'utf8');
}

/** @param {string} arquivo */
function lerPagina(arquivo) {
  const html = ler(arquivo);
  if (!lerHtml(html).querySelector('main')?.textContent.trim())
    throw new Error(`a página ${join(SAIDA, arquivo)} está sem conteúdo.`);
  return html;
}

function conferir() {
  const { ambiente, token } = lerAmbiente(process.env);
  if (!existsSync(SAIDA)) throw new Error(`falta o ${SAIDA}/; rode o npm run build antes.`);

  const paginas = [...new Set([...PAGINAS, ...globSync('**/*.html', { cwd: SAIDA })])];
  const ativos = globSync('**/*.*', { cwd: SAIDA }).filter(
    (arquivo) => !arquivo.endsWith('.html') && !BINARIOS.test(arquivo),
  );
  if (!ativos.some((arquivo) => arquivo.endsWith('.js')))
    throw new Error(`nenhum arquivo JavaScript em ${SAIDA}/.`);

  const metas = readFileSync('CONSTRAINTS.md', 'utf8');
  /** @type {Array<[arquivo: string, achados: string[]]>} */
  const resultados = [
    ['_headers', conferirCabecalhos(ler('_headers'), metas, ambiente)],
    ['_redirects', conferirRedirecionamentos(ler('_redirects'))],
    ...paginas.map((arquivo) => {
      const html = lerPagina(arquivo);
      return /** @type {[string, string[]]} */ ([
        arquivo,
        [...acharEmLinha(html), ...conferirScripts(html, token)],
      ]);
    }),
    ...ativos.map(
      (arquivo) => /** @type {[string, string[]]} */ ([arquivo, acharEmbutidos(ler(arquivo))]),
    ),
  ];
  const achados = resultados.flatMap(([arquivo, lista]) =>
    lista.map((achado) => `${SAIDA}/${arquivo}: ${achado}`),
  );
  return { achados, ambiente, paginas: paginas.length, ativos: ativos.length };
}

if (import.meta.main) {
  try {
    const { achados, ambiente, paginas, ativos } = conferir();
    const lido = `AMBIENTE=${ambiente}, ${paginas} páginas e ${ativos} arquivos do navegador lidos`;
    if (achados.length === 0) {
      console.log(`Build conferido: nada achado (${lido}).`);
    } else {
      console.error(
        `Build conferido: ${achados.length} achado(s) (${lido}):\n${achados.map((a) => `  ${a}`).join('\n')}`,
      );
      process.exitCode = 1;
    }
  } catch (erro) {
    console.error(`Build: não deu para conferir, ${mensagem(erro)}`);
    process.exitCode = 2;
  }
}
