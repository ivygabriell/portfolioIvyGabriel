// A medição de visitas no build de produção (CONSTRAINTS.md, "Sem rastro de quem visita"):
// os dois endereços que o build pode pedir fora do site e a prova de que o script rodou.
import type { Request } from '@playwright/test';
import { expect } from './tela';

// Os dois endereços da medição, conferidos na documentação da Cloudflare pela T01 (ADR 003).
export const SCRIPT_DA_MEDICAO = 'https://static.cloudflareinsights.com/beacon.min.js';
export const ENVIO_DA_MEDICAO = 'https://cloudflareinsights.com/cdn-cgi/rum';

/**
 * Afirma que o script da medição carregou da rede e tentou o envio. Se a rede falhar ou o
 * script não carregar, falha com o motivo, e nunca passa sem medir.
 */
export async function afirmarQueAMedicaoRodou(
  carga: Promise<Request>,
  envios: string[],
): Promise<void> {
  const script = await carga;
  const resposta = await script.response();
  expect(
    resposta?.status(),
    `o script da medição não carregou da rede: ${script.failure()?.errorText ?? 'sem resposta'}`,
  ).toBe(200);
  await expect
    .poll(() => envios, { message: 'o script da medição não tentou o envio' })
    .toContain(ENVIO_DA_MEDICAO);
}
