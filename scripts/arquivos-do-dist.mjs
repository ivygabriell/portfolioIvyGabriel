// Lista todos os arquivos do dist/, inclusive os ocultos, com o tipo que diz como conferir
// cada um. A lista é fechada: o que não está nela fica sem tipo, e a conferência recusa,
// porque a hospedagem serve tudo o que estiver na pasta. Mudar este arquivo para uma meta
// passar vale como mudar o CONSTRAINTS.md.
import { readdirSync } from 'node:fs';
import { extname, join, relative, sep } from 'node:path';

/**
 * - pagina: HTML. - xml: SVG e mapa do site, que o navegador lê como XML.
 * - codigo: JavaScript e CSS. - outro: o navegador não executa nem busca nada nele.
 * @typedef {'pagina' | 'xml' | 'codigo' | 'outro'} Tipo
 */

/** @type {Map<string, Tipo>} */
const TIPO_POR_EXTENSAO = new Map([
  ['.html', 'pagina'],
  ['.svg', 'xml'],
  ['.xml', 'xml'],
  ['.js', 'codigo'],
  ['.css', 'codigo'],
  ['.txt', 'outro'],
  ['.pdf', 'outro'],
  ['.png', 'outro'],
  ['.jpg', 'outro'],
  ['.jpeg', 'outro'],
  ['.webp', 'outro'],
  ['.avif', 'outro'],
  ['.ico', 'outro'],
  ['.woff2', 'outro'],
]);

// Os arquivos de configuração da hospedagem, que têm conferência própria.
const DA_HOSPEDAGEM = ['_headers', '_redirects'];

/**
 * @param {string} pasta
 * @returns {Array<{ arquivo: string, tipo: Tipo | null }>}
 */
export function listarArquivos(pasta) {
  return readdirSync(pasta, { recursive: true, withFileTypes: true })
    .filter((item) => !item.isDirectory())
    .map((item) => {
      const arquivo = relative(pasta, join(item.parentPath, item.name)).split(sep).join('/');
      // Um atalho (link simbólico) aponta para outro lugar: não é um arquivo do build.
      if (!item.isFile()) return { arquivo, tipo: null };
      if (DA_HOSPEDAGEM.includes(arquivo)) return { arquivo, tipo: 'outro' };
      return { arquivo, tipo: TIPO_POR_EXTENSAO.get(extname(arquivo)) ?? null };
    });
}
