#!/usr/bin/env node
// Confere o dist/ de um build com as regras do CONSTRAINTS.md. Este arquivo só lê os
// arquivos e junta os achados; cada regra está no seu conferir-<regra>.mjs. Mudar um deles
// para uma meta passar vale como mudar o CONSTRAINTS.md.
//
// Uso: npm run check:build, com as mesmas variáveis do build que gerou o dist/.
// Código 0: nada achado. Código 1: achou. Código 2: não deu para medir (variável errada,
// dist/ vazio, página ou arquivo faltando, jsdom ausente).
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { lerAmbiente } from './ambiente.mjs';
import { mensagem } from './apoio.mjs';
import { listarArquivos } from './arquivos-do-dist.mjs';
import { conferirArquivosDaPagina } from './conferir-arquivos-da-pagina.mjs';
import { conferirCabecalhos } from './conferir-cabecalhos.mjs';
import { acharEmbutidos, acharEmLinha } from './conferir-em-linha.mjs';
import {
  conferirEnderecos,
  conferirMapa,
  conferirRobots,
  enderecosDoSite,
} from './conferir-enderecos.mjs';
import { conferirMedicao } from './conferir-medicao.mjs';
import { conferirRedirecionamentos } from './conferir-redirecionamentos.mjs';
import { lerHtml } from './ler-html.mjs';

const SAIDA = 'dist';
// Sem uma destas páginas, a conferência não mediu o site inteiro.
const PAGINAS = ['index.html', 'pt/index.html', 'en/index.html', '404.html', 'en/404.html'];

/** @param {string} arquivo */
function ler(arquivo) {
  const caminho = join(SAIDA, arquivo);
  if (!existsSync(caminho)) throw new Error(`falta o ${caminho}; rode o npm run build antes.`);
  return readFileSync(caminho, 'utf8');
}

/** @param {string} caminho */
function tamanho(caminho) {
  const item = statSync(join(SAIDA, caminho), { throwIfNoEntry: false });
  return item?.isFile() ? item.size : 0;
}

/** @param {string} arquivo */
function lerPagina(arquivo) {
  const html = ler(arquivo);
  if (!lerHtml(html).querySelector('main')?.textContent.trim())
    throw new Error('a página está sem conteúdo no <main>.');
  return html;
}

/**
 * Os achados de um arquivo, conforme o tipo dele.
 * @param {string} arquivo
 * @param {import('./arquivos-do-dist.mjs').Tipo | null} tipo
 * @param {import('./ambiente.mjs').Site} site
 * @returns {string[]}
 */
function conferirArquivo(arquivo, tipo, site) {
  switch (tipo) {
    case 'pagina': {
      const html = lerPagina(arquivo);
      return [
        ...acharEmLinha(html),
        ...conferirEnderecos(html, site),
        ...conferirArquivosDaPagina(html, tamanho),
        ...(site.token ? conferirMedicao(html, site.token, arquivo) : []),
      ];
    }
    case 'xml': {
      const xml = ler(arquivo);
      return [...acharEmLinha(xml, 'xml'), ...conferirEnderecos(xml, site, 'xml')];
    }
    case 'codigo':
      return acharEmbutidos(ler(arquivo));
    case 'outro':
      return [];
    default:
      return ['tipo de arquivo que a conferência não conhece'];
  }
}

/**
 * Põe o nome do arquivo no erro de uma conferência que não terminou.
 * @param {string} arquivo
 * @param {() => string[]} conferencia
 */
function comNomeNoErro(arquivo, conferencia) {
  try {
    return conferencia();
  } catch (erro) {
    throw new Error(`${SAIDA}/${arquivo}: ${mensagem(erro)}`, { cause: erro });
  }
}

function conferir() {
  const site = lerAmbiente(process.env);
  if (!existsSync(SAIDA)) throw new Error(`falta o ${SAIDA}/; rode o npm run build antes.`);

  const arquivos = listarArquivos(SAIDA);
  const falta = PAGINAS.find((pagina) => !arquivos.some(({ arquivo }) => arquivo === pagina));
  if (falta) throw new Error(`falta a página ${join(SAIDA, falta)}; rode o npm run build antes.`);
  if (!arquivos.some(({ arquivo }) => arquivo.endsWith('.js')))
    throw new Error(`nenhum arquivo JavaScript em ${SAIDA}/.`);
  // Sem nenhum endereço do site nas páginas, não dá para saber com qual SITE_URL foram feitas.
  if (PAGINAS.every((pagina) => enderecosDoSite(ler(pagina)).length === 0))
    throw new Error('nenhuma página diz o endereço do site, para comparar com o SITE_URL.');

  const metas = readFileSync('CONSTRAINTS.md', 'utf8');
  const porArquivo = [
    { arquivo: '_headers', achados: conferirCabecalhos(ler('_headers'), metas, site.ambiente) },
    { arquivo: '_redirects', achados: conferirRedirecionamentos(ler('_redirects')) },
    { arquivo: 'robots.txt', achados: conferirRobots(ler('robots.txt'), site.siteUrl) },
    {
      arquivo: 'sitemap.xml',
      achados: comNomeNoErro('sitemap.xml', () => conferirMapa(ler('sitemap.xml'))),
    },
    ...arquivos.map(({ arquivo, tipo }) => ({
      arquivo,
      achados: comNomeNoErro(arquivo, () => conferirArquivo(arquivo, tipo, site)),
    })),
  ];
  return {
    achados: porArquivo.flatMap(({ arquivo, achados }) =>
      achados.map((achado) => `${SAIDA}/${arquivo}: ${achado}`),
    ),
    ambiente: site.ambiente,
    paginas: arquivos.filter(({ tipo }) => tipo === 'pagina').length,
    total: arquivos.length,
  };
}

if (import.meta.main) {
  try {
    const { achados, ambiente, paginas, total } = conferir();
    const lido = `AMBIENTE=${ambiente}, ${total} arquivos, ${paginas} páginas`;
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
