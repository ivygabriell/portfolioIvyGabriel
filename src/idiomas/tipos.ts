// Os tipos dos textos de interface. Cada idioma é um arquivo (pt.ts, en.ts) com o mesmo
// formato: um idioma novo entra com um arquivo e uma entrada em textos.ts.
import type { Projeto } from '../conteudo/esquemas';

export type Idioma = 'pt' | 'en';

/** As seções do início, na ordem da página (requisitos.md). A âncora é a mesma nos dois idiomas (R-02). */
export const SECOES = [
  'projetos',
  'ecossistema',
  'quem-constroi',
  'habilidades',
  'experiencia',
  'sobre-mim',
  'certificacoes',
  'contato',
] as const;
export type Secao = (typeof SECOES)[number];

export interface Textos {
  /** O valor do <html lang>. */
  readonly lang: 'pt-BR' | 'en';
  readonly secoes: Readonly<Record<Secao, string>>;
  readonly cabecalho: {
    /** Antes da modalidade do conteúdo: "Aberto a vagas, remoto ou híbrido" (R-01). */
    readonly aberto: string;
  };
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
  };
  readonly projetos: {
    /** A frase embaixo do título, pelo número de projetos de finanças, de 1 em diante (R-03). */
    readonly abertura: (quantos: number) => string;
    readonly estados: Readonly<Record<Projeto['estado'], string>>;
    readonly cliente: string;
    readonly detalhes: string;
    readonly codigo: string;
    readonly demonstracao: string;
    /** Entra no lugar do link, quando não há demonstração. */
    readonly semDemonstracao: string;
    /** O fim do nome do botão e dos links, só para quem ouve: "Detalhes" + "de Loja". */
    readonly doProjeto: (titulo: string) => string;
    /** O nome das duas listas, para o leitor de tela. */
    readonly tecnologias: string;
    readonly tecnologiasPlanejadas: string;
    /** A palavra à vista depois das tecnologias planejadas. */
    readonly planejada: string;
  };
  readonly habilidades: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** A contagem de itens de uma categoria, no singular com um: "1 item", "7 itens". */
    readonly contagem: (quantos: number) => string;
    /** A marca da categoria com rede, ao lado da contagem. */
    readonly rede: string;
  };
  readonly experiencia: {
    /** A frase ao lado do título: quantas são e, se todas correm hoje, que é ao mesmo tempo. */
    readonly abertura: (quantas: number, aoMesmoTempo: boolean) => string;
    readonly clt: string;
    /** O trabalho atual sem a data de início. */
    readonly atual: string;
    /** O período que ainda corre: "desde março de 2026". */
    readonly desde: (inicio: string) => string;
    /** O período terminado: "2021 a 2023". */
    readonly entre: (inicio: string, fim: string) => string;
  };
  readonly sobre: {
    /** O título da lista das soft skills. */
    readonly acessos: string;
    /** O estado de cada acesso, depois do nome. */
    readonly liberado: string;
    /** A colocação do prêmio: "1º", "1st". */
    readonly ordinal: (colocacao: number) => string;
    readonly lugar: string;
    readonly verPost: string;
    /** O fim do nome do link do prêmio, só para quem ouve. */
    readonly sobreOPremio: string;
    /** O total de um emissor: "60 horas de cursos". */
    readonly horas: (quantas: number) => string;
  };
  readonly contato: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** O botão de copiar o e-mail e as duas mensagens dele (R-06). */
    readonly copiar: string;
    readonly copiado: string;
    readonly naoCopiado: string;
  };
  /** O nome da peça que a imagem de prévia do link ainda desenha (src/previa/desenhar.tsx). */
  readonly pecas: { readonly api: string };
  readonly rodape: {
    /** Vem antes do foco do conteúdo, como em "foco em sistemas financeiros". */
    readonly focoEm: string;
    readonly email: string;
    readonly voltarAoTopo: string;
  };
  readonly naoEncontrada: {
    readonly titulo: string;
    readonly mensagem: string;
    readonly explicacao: string;
    readonly voltar: string;
    readonly verProjetos: string;
  };
}
