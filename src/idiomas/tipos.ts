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
    /** O nome da escolha do idioma, no cabeçalho e no rodapé. */
    readonly rotulo: string;
  };
  readonly menu: {
    /** O nome da navegação das seções. */
    readonly rotulo: string;
    /** O que o botão diz com o menu aberto. */
    readonly fechar: string;
  };
  readonly topo: {
    /** O botão do currículo em PDF do idioma (R-12). */
    readonly curriculo: string;
    /** O marcador no lugar da foto, até o conteúdo real (T18). É enfeite, fora do leitor de tela. */
    readonly avatarADefinir: string;
  };
  readonly habilidades: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** A contagem de itens de um módulo, no singular com um: "1 item", "7 itens". */
    readonly contagem: (quantos: number) => string;
    /** A marca do módulo da rede, ao lado da contagem; a curta vale abaixo de 768 px. */
    readonly rede: string;
    readonly redeCurta: string;
  };
  readonly contato: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** Embaixo da peça que fecha o trilho; o ✓ é desenho, do CSS. */
    readonly completo: string;
    /** O botão de copiar o e-mail e as duas mensagens dele (R-06). */
    readonly copiar: string;
    readonly copiado: string;
    readonly naoCopiado: string;
  };
  /** O nome acessível de cada peça do sistema (design-system.md, "Peças do sistema" e R4). */
  readonly pecas: {
    readonly ci: string;
    readonly conteiner: string;
    readonly requisicao: string;
    readonly tela: string;
  };
  readonly rodape: {
    /** Vem antes do foco do conteúdo, como em "foco em sistemas financeiros". */
    readonly focoEm: string;
    readonly email: string;
    readonly voltarAoTopo: string;
    /** A despedida dos bots na estação do rodapé: enfeite, fora do leitor de tela. */
    readonly ateLogo: string;
  };
  readonly naoEncontrada: {
    readonly titulo: string;
    readonly mensagem: string;
    readonly explicacao: string;
    readonly voltar: string;
    readonly verProjetos: string;
  };
}
