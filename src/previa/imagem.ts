// A imagem de prévia de cada idioma (R-07), achada no build pelo scripts/imagem-de-previa.mjs.
import type { Idioma } from '../idiomas/tipos';

/** As medidas que o LinkedIn e o WhatsApp mostram sem cortar, em pixels. */
export const LARGURA = 1200;
export const ALTURA = 630;

export interface ImagemDaPrevia {
  readonly endereco: string;
  /** O que está escrito na imagem, guardado no próprio arquivo quando ela foi desenhada. */
  readonly textos: string;
}

/** A imagem de cada idioma que tem uma. */
export type ImagensDaPrevia = Readonly<Partial<Record<Idioma, ImagemDaPrevia>>>;
