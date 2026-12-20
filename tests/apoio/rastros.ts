// O que "Sem rastro de quem visita" (CONSTRAINTS.md) conta numa página: cookies,
// localStorage, sessionStorage, bancos do IndexedDB e as requisições a outro domínio.
import type { BrowserContext, Page } from '@playwright/test';

export interface Rastros {
  cookies: string[];
  localStorage: number;
  sessionStorage: number;
  indexedDB: string[];
  foraDoSite: string[];
}

/** Guarda o endereço de cada requisição do contexto, a partir de agora. */
export function registrarRequisicoes(contexto: BrowserContext): string[] {
  const enderecos: string[] = [];
  contexto.on('request', (requisicao) => {
    enderecos.push(requisicao.url());
  });
  return enderecos;
}

/** Os rastros da página; permitidos são os endereços exatos de fora que o build pode pedir. */
export async function rastrosDe(
  pagina: Page,
  requisicoes: string[],
  permitidos: string[] = [],
): Promise<Rastros> {
  const site = new URL(pagina.url()).origin;
  const armazenamento = await pagina.evaluate(async () => ({
    localStorage: localStorage.length,
    sessionStorage: sessionStorage.length,
    indexedDB: (await indexedDB.databases()).map((banco) => banco.name ?? '(sem nome)'),
  }));
  const cookies = await pagina.context().cookies();
  return {
    cookies: cookies.map((cookie) => `${cookie.name} (${cookie.domain})`),
    ...armazenamento,
    foraDoSite: requisicoes.filter(
      (endereco) => new URL(endereco).origin !== site && !permitidos.includes(endereco),
    ),
  };
}

export const SEM_RASTRO: Rastros = {
  cookies: [],
  localStorage: 0,
  sessionStorage: 0,
  indexedDB: [],
  foraDoSite: [],
};
