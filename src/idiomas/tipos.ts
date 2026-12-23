// Os tipos dos textos de interface. Cada idioma é um arquivo (pt.ts, en.ts) com o mesmo
// formato: um idioma novo entra com um arquivo e uma entrada em textos.ts.
import type { Experiencia, Projeto } from '../conteudo/esquemas';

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
  readonly projetos: {
    /** A frase embaixo do título, pelo número de projetos de finanças, de 1 em diante (R-03). */
    readonly abertura: (quantos: number) => string;
    readonly estados: Readonly<Record<Projeto['estado'], string>>;
    /** O rótulo de cada texto do projeto. */
    readonly rotulos: Readonly<
      Record<'financas' | 'problema' | 'oQueFiz' | 'decisao' | 'aprendizado', string>
    >;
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
    /** A contagem de itens de um módulo, no singular com um: "1 item", "7 itens". */
    readonly contagem: (quantos: number) => string;
    /** A marca do módulo da rede, ao lado da contagem; a curta vale abaixo de 768 px. */
    readonly rede: string;
    readonly redeCurta: string;
  };
  readonly experiencia: {
    /** A frase embaixo do título da seção. */
    readonly abertura: string;
    /** O nível de cada registro, em palavra; a forma ao lado é enfeite. */
    readonly niveis: Readonly<Record<Experiencia['area'], string>>;
    /** O vínculo CLT, com o nome que quem lê naquele idioma entende. */
    readonly clt: string;
    /** O período de um trabalho atual sem a data de início. */
    readonly atual: string;
    /** O que vem depois do mês do início: a ligação até o mês do fim ou, sem o fim, o "atual". */
    readonly depoisDoInicio: (temFim: boolean) => string;
  };
  readonly sobre: {
    /** O rótulo da faixa do crachá (4B). */
    readonly cracha: string;
    /** O título da lista das soft skills. */
    readonly acessos: string;
    /** O estado de cada acesso; abaixo de 768 px, só para quem ouve. */
    readonly liberado: string;
    /** A colocação do prêmio: "1º", "1st". */
    readonly ordinal: (colocacao: number) => string;
    readonly lugar: string;
    readonly verPost: string;
    /** O fim do nome do link do prêmio, só para quem ouve. */
    readonly sobreOPremio: string;
    readonly certificacoes: string;
    /** O total de um emissor: "60 horas de cursos". */
    readonly horas: (quantas: number) => string;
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
    readonly api: string;
    readonly autenticacao: string;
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
