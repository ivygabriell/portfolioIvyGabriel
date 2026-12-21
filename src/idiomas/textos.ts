// Os textos e os endereços de cada idioma, num mapa (Estratégia como mapa): um idioma novo
// entra com uma entrada aqui, sem if nem switch nas páginas.
import { en } from './en';
import { pt } from './pt';
import type { Idioma, Textos } from './tipos';

export const TEXTOS: Readonly<Record<Idioma, Textos>> = { pt, en };

/** O início de cada idioma: os únicos destinos da troca de idioma e da raiz (R-02). */
export const INICIO: Readonly<Record<Idioma, string>> = { pt: '/pt/', en: '/en/' };

/** O outro idioma do site. */
export const OUTRO: Readonly<Record<Idioma, Idioma>> = { pt: 'en', en: 'pt' };

/**
 * O nome de cada idioma escrito nele mesmo, como no link que leva a ele. Não se traduz:
 * em /pt/ o link do inglês diz "English", com lang="en".
 */
export const NOME_DO_IDIOMA: Readonly<Record<Idioma, string>> = {
  pt: 'Português',
  en: 'English',
};
