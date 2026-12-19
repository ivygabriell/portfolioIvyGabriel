// Confere o script da medição no build de produção: um por página, com o token do build
// (SPEC.md e ADR 003). Na prévia, o conferir-enderecos.mjs recusa qualquer script de fora.
// Mudar este arquivo para uma meta passar vale como mudar o CONSTRAINTS.md.
import { elementos, lerHtml } from './ler-html.mjs';

export const SCRIPT_DA_MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';

/**
 * @param {string} html
 * @param {string} token
 */
export function conferirMedicao(html, token) {
  const scripts = elementos(lerHtml(html)).filter(
    (elemento) =>
      elemento.localName === 'script' && elemento.getAttribute('src') === SCRIPT_DA_MEDICAO,
  );
  if (scripts.length === 0) return ['sem o script da medição'];
  if (scripts.length > 1) return ['mais de um script da medição'];
  return scripts[0]?.getAttribute('data-cf-beacon') === JSON.stringify({ token })
    ? []
    : ['o script da medição não leva o token deste build'];
}
