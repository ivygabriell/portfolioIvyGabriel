// Confere os scripts de outros endereços: só o da medição, e só na produção (CONSTRAINTS.md,
// "Sem rastro de quem visita"). Mudar este arquivo para uma meta passar vale
// como mudar o CONSTRAINTS.md.
import { elementos, lerHtml } from './ler-html.mjs';

const MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';

/**
 * Na produção, um script da medição por página, com o token do build. Nenhum outro script
 * vem de fora, e na prévia nenhum vem.
 * @param {string} html
 * @param {string | null} token
 */
export function conferirScripts(html, token) {
  const deFora = elementos(lerHtml(html)).filter(
    (elemento) =>
      elemento.localName === 'script' &&
      elemento.hasAttribute('src') &&
      !/^\/[^/\\]/.test(elemento.getAttribute('src') ?? ''),
  );
  const daMedicao = token ? deFora.filter((script) => script.getAttribute('src') === MEDICAO) : [];
  const achados = deFora
    .filter((script) => !daMedicao.includes(script))
    .map((script) => `script de outro endereço: ${script.getAttribute('src')}`);

  if (token && daMedicao.length === 0) achados.push('sem o script da medição');
  if (daMedicao.length > 1) achados.push('mais de um script da medição');
  if (daMedicao.some((s) => s.getAttribute('data-cf-beacon') !== JSON.stringify({ token })))
    achados.push('o script da medição não leva o token deste build');
  return achados;
}
