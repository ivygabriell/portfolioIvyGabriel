// Os tipos dos textos de interface. Cada idioma é um arquivo (pt.ts, en.ts) com o mesmo
// formato: um idioma novo entra com um arquivo e uma entrada em textos.ts.
export type Idioma = 'pt' | 'en';

/** As seções do início, na ordem da página. A âncora é a mesma nos dois idiomas (R-02). */
export const SECOES = ['projetos', 'habilidades', 'experiencia', 'sobre-mim', 'contato'] as const;
export type Secao = (typeof SECOES)[number];

export interface Textos {
  /** O valor do <html lang>. */
  readonly lang: 'pt-BR' | 'en';
  readonly secoes: Readonly<Record<Secao, string>>;
  readonly idioma: {
    /** O rótulo da navegação que leva ao outro idioma. */
    readonly rotulo: string;
  };
  readonly naoEncontrada: {
    readonly titulo: string;
    readonly mensagem: string;
    readonly explicacao: string;
    readonly voltar: string;
    readonly verProjetos: string;
  };
}
