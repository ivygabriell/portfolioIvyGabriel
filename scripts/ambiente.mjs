// As variáveis do build (CONSTRAINTS.md, "Ambiente explícito"), conferidas antes de
// qualquer arquivo ser gerado. Nenhuma tem valor presumido na produção: um engano faz o
// build falhar, em vez de publicar com a configuração errada. Mudar este arquivo para uma
// meta passar vale como mudar o CONSTRAINTS.md.

// Domínio reservado para testes (RFC 2606): na prévia, um endereço absoluto que ninguém
// definiu não aponta para o site de ninguém.
const SITE_DA_PREVIA = 'https://previa.test';

/**
 * @typedef {'previa' | 'producao'} Ambiente
 * @typedef {{ ambiente: Ambiente, siteUrl: string, token: string | null }} Site
 */

/**
 * Só https:// e o domínio, sem a barra do fim.
 * @param {string} valor
 */
function lerSiteUrl(valor) {
  const url = URL.canParse(valor) ? new URL(valor) : null;
  if (url?.protocol !== 'https:' || (valor !== url.origin && valor !== `${url.origin}/`))
    throw new Error(`SITE_URL precisa ser só https:// e o domínio; veio "${valor}".`);
  return url.origin;
}

/**
 * @param {Record<string, string | undefined>} variaveis
 * @returns {Site}
 */
export function lerAmbiente(variaveis) {
  const { AMBIENTE: ambiente, SITE_URL: siteUrl, CF_ANALYTICS_TOKEN: token } = variaveis;

  if (!ambiente)
    throw new Error(
      'AMBIENTE não foi definido. Use previa ou producao. Na máquina: AMBIENTE=previa npm run build.',
    );

  if (ambiente === 'previa') {
    if (token)
      throw new Error(
        'AMBIENTE=previa não aceita o CF_ANALYTICS_TOKEN: a prévia não mede visitas.',
      );
    return { ambiente, siteUrl: siteUrl ? lerSiteUrl(siteUrl) : SITE_DA_PREVIA, token: null };
  }

  if (ambiente === 'producao') {
    if (!token) throw new Error('AMBIENTE=producao pede o CF_ANALYTICS_TOKEN.');
    if (!/^[A-Za-z0-9-]+$/.test(token))
      throw new Error('CF_ANALYTICS_TOKEN só aceita letras, números e hífen.');
    if (!siteUrl) throw new Error('AMBIENTE=producao pede o SITE_URL, o endereço do site.');
    return { ambiente, siteUrl: lerSiteUrl(siteUrl), token };
  }

  throw new Error(`AMBIENTE="${ambiente}" não existe. Use previa ou producao.`);
}
