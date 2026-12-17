// Confere a linha "Redirecionamentos fixos" do CONSTRAINTS.md: nenhum destino do _redirects
// sai do site nem é montado a partir do endereço pedido. Mudar este arquivo para
// uma meta passar vale como mudar o CONSTRAINTS.md.

/**
 * Formato: https://developers.cloudflare.com/workers/static-assets/redirects/
 * @param {string} texto
 */
export function conferirRedirecionamentos(texto) {
  const regras = texto
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha && !linha.startsWith('#'));
  if (regras.length === 0) throw new Error('nenhum redirecionamento para conferir.');

  return regras.flatMap((regra) => {
    const [, destino = '', codigo = '302', ...resto] = regra.split(/\s+/);
    const fixo = /^\/[^/\\]/.test(destino) && !/:[a-z]/i.test(destino);
    // "/.//evil.com" só vira "//evil.com" depois de resolvido, como a hospedagem faz.
    const foraDoSite = fixo && new URL(destino, 'https://site.test').pathname.startsWith('//');
    if (!fixo || foraDoSite) return [`o destino não é um caminho fixo do site: ${regra}`];
    if (!/^30[12378]$/.test(codigo) || resto.length > 0) return [`regra inválida: ${regra}`];
    return [];
  });
}
