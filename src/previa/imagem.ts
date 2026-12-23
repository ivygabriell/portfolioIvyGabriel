// A imagem de prévia de cada idioma (R-07), achada no build pelo scripts/png-da-previa.mjs.
import type { Idioma } from '../idiomas/tipos';

export interface ImagemDaPrevia {
  readonly endereco: string;
  /** As medidas do arquivo, em pixels. */
  readonly largura: number;
  readonly altura: number;
  /** O que está escrito na imagem, guardado no próprio arquivo quando ela foi desenhada. */
  readonly textos: string;
}

/** A imagem de cada idioma que tem uma. */
export type ImagensDaPrevia = Readonly<Partial<Record<Idioma, ImagemDaPrevia>>>;
