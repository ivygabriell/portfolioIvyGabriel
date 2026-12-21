// Confere o script da medição no build de produção, com o token do build (SPEC.md e
// ADR 003): exatamente um em cada página, e nenhum na raiz. A raiz só salta para o idioma do
// navegador (R-02), e a visita conta uma vez, na página de destino (R-10). As páginas não
// encontradas (404.html e en/404.html) contam como as outras: exatamente um.
// Na prévia, o conferir-enderecos.mjs recusa qualquer script de fora.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
import { posix } from 'node:path';
import { elementos, lerHtml } from './ler-html.mjs';

export const SCRIPT_DA_MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';

// A raiz, pelo caminho relativo ao dist/. Só ela: pt/index.html e en/index.html não.
const RAIZ = 'index.html';

/**
 * @param {string} html
 * @param {string} token
 * @param {string} arquivo O caminho da página, relativo ao dist/, como pt/index.html.
 */
export function conferirMedicao(html, token, arquivo) {
  const scripts = elementos(lerHtml(html)).filter(
    (elemento) =>
      elemento.localName === 'script' && elemento.getAttribute('src') === SCRIPT_DA_MEDICAO,
  );
  if (posix.normalize(arquivo) === RAIZ)
    return scripts.length === 0
      ? []
      : ['script da medição na raiz, que só salta para o idioma do navegador'];
  if (scripts.length === 0) return ['sem o script da medição'];
  if (scripts.length > 1) return ['mais de um script da medição'];
  return scripts[0]?.getAttribute('data-cf-beacon') === JSON.stringify({ token })
    ? []
    : ['o script da medição não leva o token deste build'];
}
