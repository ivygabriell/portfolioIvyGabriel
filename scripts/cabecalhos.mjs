// O conteúdo do dist/_headers, por ambiente. A lista é a de "Cabeçalhos exigidos" do
// CONSTRAINTS.md, e o scripts/conferir-build.mjs compara as duas. Mudar este arquivo para
// uma meta passar vale como mudar o CONSTRAINTS.md.
// Formato: https://developers.cloudflare.com/workers/static-assets/headers/

// Os endereços da medição instalada à mão, só na produção:
// https://developers.cloudflare.com/web-analytics/faq/
const SCRIPT_DA_MEDICAO = 'https://static.cloudflareinsights.com';
const ENVIO_DA_MEDICAO = 'https://cloudflareinsights.com';

/** @param {import('./ambiente.mjs').Ambiente} ambiente */
export function gerarCabecalhos(ambiente) {
  const producao = ambiente === 'producao';

  const csp = [
    "default-src 'none'",
    producao ? `script-src 'self' ${SCRIPT_DA_MEDICAO}` : "script-src 'self'",
    producao ? `connect-src 'self' ${ENVIO_DA_MEDICAO}` : "connect-src 'self'",
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "media-src 'self'",
    "manifest-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');

  const cabecalhos = [
    `Content-Security-Policy: ${csp}`,
    'X-Content-Type-Options: nosniff',
    'Referrer-Policy: strict-origin-when-cross-origin',
    'Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-write=(self)',
    'Cross-Origin-Opener-Policy: same-origin',
    'X-Frame-Options: DENY',
  ];
  // A prévia fica fora dos buscadores.
  if (!producao) cabecalhos.push('X-Robots-Tag: noindex');

  return `/*\n${cabecalhos.map((cabecalho) => `  ${cabecalho}\n`).join('')}`;
}
