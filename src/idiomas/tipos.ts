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
    /** O lugar do retrato, enquanto a foto não existe. */
    readonly avatar: string;
    /** O texto alternativo da foto. */
    readonly foto: (nome: string) => string;
  };
  readonly projetos: {
    /**
     * A frase da abertura, pelo número de projetos de finanças, de 1 em diante (R-03). Com o
     * método entre os projetos, ela também o cita.
     */
    readonly abertura: (quantos: number, comMetodo: boolean) => string;
    readonly estados: Readonly<Record<Projeto['estado'], string>>;
    readonly codigo: string;
    /** Entra no lugar do link do código, quando não há repositório público. */
    readonly codigoEmBreve: string;
    readonly demonstracao: string;
    /** O fim do nome dos links, só para quem ouve: "Código" + "de Loja". */
    readonly doProjeto: (titulo: string) => string;
    /** O nome da lista, para o leitor de tela. */
    readonly tecnologias: string;
    /** A palavra ao lado de cada tecnologia planejada. */
    readonly planejada: string;
  };
  readonly ecossistema: {
    /** Quantos projetos são e, enquanto for assim, que a ligação entre eles é planejada (R-37). */
    readonly abertura: (quantos: number, planejada: boolean) => string;
  };
  readonly quemConstroi: {
    /** O botão que faz as letras do título caírem de novo (R-38). */
    readonly derrubar: string;
  };
  readonly habilidades: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** O nome da faixa de botões, para o leitor de tela. */
    readonly categorias: string;
    /** O mesmo botão: solta as peças, e depois as devolve ao lugar. */
    readonly baguncar: string;
    readonly montar: string;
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
    /** Ao lado do título: o crachá libera o acesso. */
    readonly frase: string;
    /** A colocação do prêmio: "1º", "1st". */
    readonly ordinal: (colocacao: number) => string;
    readonly lugar: string;
    readonly verPost: string;
    /** O fim do nome do link do prêmio, só para quem ouve. */
    readonly sobreOPremio: string;
    /** O total de um emissor, que fecha a frase: "60 horas de cursos." */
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
