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

/** A sigla que aparece nos links de idioma. O nome completo vai junto, só para quem ouve. */
export const SIGLA: Readonly<Record<Idioma, string>> = { pt: 'PT', en: 'EN' };

/** O que o botão do menu diz fechado: a palavra é a mesma nos dois idiomas. */
export const MENU = 'Menu';

/** Os bots com o mesmo nome nos dois idiomas; o da Revisão está nos textos de cada um. */
export const NOME_DO_BOT = { builder: 'Builder', designer: 'Designer', lead: 'Lead' } as const;

/**
 * O lang de um texto do conteúdo que é igual nos dois idiomas, como "Full Stack Developer": é
 * inglês também na página em português, e o leitor de tela precisa saber (WCAG 3.1.2).
 */
export function langDoTexto(texto: Readonly<Record<Idioma, string>>): 'en' | undefined {
  return texto.pt === texto.en ? 'en' : undefined;
}
