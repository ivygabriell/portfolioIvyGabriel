// O contrato entre os arquivos de conteudo/ e as páginas (R-04): o formato de cada arquivo,
// conferido no build com o Zod. Cada esquema é estrito, e um campo que não existe também
// falha, para um erro de digitação não sumir calado.
// https://zod.dev/api
import { z } from 'zod';

/**
 * A mensagem de um valor errado. O valor que falta fica com o "obrigatório" de validar.ts:
 * a função devolve undefined, e o Zod passa a vez para o mapa de erros de lá.
 * https://zod.dev/error-customization
 */
function seVeio(mensagem: string) {
  return (problema: { input?: unknown }) => (problema.input === undefined ? undefined : mensagem);
}

/** Texto que não pode ficar vazio. */
const texto = z.string().trim().min(1);

/** O mesmo texto nos dois idiomas (R-02): faltar um deles falha no build. */
const textoNosDoisIdiomas = z.strictObject({ pt: texto, en: texto });

/**
 * O texto que se conta ou se compara: o acento escrito de dois jeitos no Unicode vira um só, e
 * uma quebra de linha, vários espaços ou o espaço que não quebra viram um espaço comum.
 */
const textoCorrido = z
  .string()
  .normalize('NFC')
  .overwrite((valor) => valor.replace(/\s+/g, ' '))
  .trim()
  .min(1);
const corridoNosDoisIdiomas = z.strictObject({ pt: textoCorrido, en: textoCorrido });

/** O texto curto nos dois idiomas: até 90 caracteres em cada um. */
const ate90 = textoCorrido.max(90, { error: 'precisa ter até 90 caracteres' });
const textoCurto = z.strictObject({ pt: ate90, en: ate90 });

/** O prompt do topo (R-01): até 40 caracteres em cada idioma. */
const ate40 = textoCorrido.max(40, { error: 'precisa ter até 40 caracteres' });
const textoDoPrompt = z.strictObject({ pt: ate40, en: ate40 });

/** O texto do sobre mim (R-19): de 1 a 3 parágrafos, até 400 caracteres somados em cada idioma. */
const paragrafo = z
  .string()
  .refine((valor) => !/\n\s*\n/.test(valor.trim()), {
    error: 'tem uma linha em branco; faça de cada parágrafo um item da lista',
    abort: true,
  })
  .pipe(textoCorrido);
const textoDoSobreMim = z
  .array(z.strictObject({ pt: paragrafo, en: paragrafo }))
  .min(1)
  .max(3, { error: 'precisa ter até 3 parágrafos' })
  .superRefine((paragrafos, ctx) => {
    for (const idioma of ['pt', 'en'] as const) {
      const total = paragrafos.reduce((soma, paragrafo) => soma + [...paragrafo[idioma]].length, 0);
      if (total > 400)
        ctx.addIssue({
          code: 'custom',
          message: `precisa ter até 400 caracteres em ${idioma}, somando os parágrafos; tem ${total}`,
        });
    }
  });

/**
 * Só https:// (CONSTRAINTS.md, "Texto como texto"): barra javascript:, data:, http: e o
 * endereço sem protocolo. Também barra o usuário antes do "@": em https://site@outro, quem lê vê
 * "site", e o navegador abre "outro".
 */
const link = z
  .string({ error: seVeio('precisa ser um endereço que começa com https://') })
  .refine((valor) => /^https:\/\/[^\s/]+\S*$/.test(valor) && URL.canParse(valor), {
    error: 'precisa ser um endereço que começa com https://',
    // Sem um endereço válido, a regra seguinte não tem o que ler.
    abort: true,
  })
  .refine((valor) => new URL(valor).username === '' && new URL(valor).password === '', {
    error: 'apague o que vem antes do "@": o navegador abre o site que vem depois dele',
  });

/**
 * O link que nunca precisa do "?" nem do "#": LinkedIn, GitHub, repositório, certificado e
 * prêmio. Ali ficam os parâmetros de rastreamento que as redes põem ao copiar o endereço (R-19),
 * e um deles pode dizer quem o copiou. Valem também os dois escritos como código (%3F e %23), o
 * "？" largo e o utm_ solto.
 */
const linkSemRastro = link.refine((valor) => !/[?#？]|%3f|%23|utm_/i.test(valor), {
  error: 'apague o endereço do "?" ou do "#" em diante: ali ficam os parâmetros de rastreamento',
});

/**
 * Os parâmetros de rastreamento conhecidos, pelo nome inteiro (o utm_ vale com qualquer final):
 * vêm depois de "?", "#", "&" ou ";", e acabam no "=", no parâmetro seguinte ou no fim.
 */
const RASTREAMENTO = /[?？#&;](utm_[^=&#;]*|fbclid|gclid|igshid|si|trk|rcm)([=&#;]|$)/i;

/**
 * O link da demonstração, que pode precisar do "?" para abrir na tela certa: só os parâmetros de
 * rastreamento ficam de fora. A comparação desfaz antes os códigos, porque %3F é "?" e %75 é "u".
 */
const linkDaDemonstracao = link.refine(
  (valor) =>
    !RASTREAMENTO.test(
      valor.replace(/%([0-9a-f]{2})/gi, (_, codigo: string) =>
        String.fromCharCode(parseInt(codigo, 16)),
      ),
    ),
  {
    error:
      'apague os parâmetros de rastreamento (utm_, fbclid, gclid, igshid, si, trk ou rcm): eles podem dizer quem copiou o endereço',
  },
);

/**
 * Um id: letras minúsculas, números e hífen, sem hífen nas pontas nem dobrado. É o formato do
 * nome do arquivo de cada item e do id de cada categoria.
 */
export const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const idDeCategoria = z
  .string({
    error: seVeio('use só letras minúsculas sem acento, números e hífen, como banco-de-dados'),
  })
  .regex(ID, {
    error: 'use só letras minúsculas sem acento, números e hífen, como banco-de-dados',
  });

/** Mês no formato AAAA-MM, que também ordena certo como texto. */
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;
const mes = z
  .string({ error: seVeio('precisa estar no formato AAAA-MM, como 2025-03') })
  .regex(MES, { error: 'precisa estar no formato AAAA-MM, como 2025-03' });

/** Um dia que existe no calendário, no formato AAAA-MM-DD (o Zod confere o 29 de fevereiro). */
const dia = z.iso.date({
  error: seVeio('precisa ser um dia que existe, no formato AAAA-MM-DD, como 2026-01-15'),
});

/**
 * Nome de cliente ou de empresa só entra com a autorização registrada: o dia e a forma em que
 * a pessoa permitiu (R-03 e R-05). Sem ela, o build falha. A autorização é registro, não
 * conteúdo: as páginas recebem só o nome, e ela não chega ao HTML.
 */
const nomeAutorizado = z
  .strictObject({
    nome: texto,
    // Quando a autorização falta, a mensagem diz o que escrever; o tipo errado fica com o
    // mapa de erros de validar.ts.
    autorizacao: z.strictObject(
      { data: dia, forma: texto },
      {
        error: (problema) =>
          problema.input === undefined
            ? 'só entra com a autorização registrada: a data e a forma, como autorizacao: { data: "2026-01-15", forma: "por e-mail" }'
            : undefined,
      },
    ),
  })
  .transform(({ nome }) => ({ nome }));

/**
 * Os ícones que uma categoria de habilidades pode pedir. O campo continua válido no conteúdo, mas o
 * site ainda não o mostra.
 */
export const ICONES = [
  'chaves',
  'blocos',
  'banco',
  'engrenagem',
  'lupa',
  'quadro',
  'idiomas',
  'grafo',
] as const;

/**
 * Uma categoria de habilidades. A marcada com rede: true diz que os itens são ligados em rede; só
 * uma pode ter a marca, e validar.ts acusa a segunda.
 */
const categoria = z.strictObject({
  id: idDeCategoria,
  nome: textoNosDoisIdiomas,
  icone: z.enum(ICONES).optional(),
  rede: z.literal(true, { error: seVeio('use rede: true, ou apague a linha') }).optional(),
});

/** Os desenhos dos projetos, que Projetos e o Ecossistema mostram (design-system.md). */
export const ILUSTRACOES = ['cartao', 'cubos', 'moedas', 'esferas'] as const;
export type Ilustracao = (typeof ILUSTRACOES)[number];

const inteiroMaiorQueZero = z
  .int({ error: seVeio('precisa ser um número inteiro maior que zero') })
  .positive({ error: 'precisa ser um número inteiro maior que zero' });

/** Marca o item inventado, que o build de produção recusa. */
const exemplo = z
  .literal(true, { error: seVeio('use exemplo: true, ou apague a linha') })
  .optional();

/**
 * Um período pode não ter fim (ainda em curso), mas nunca termina antes de começar. A data
 * malformada já tem o erro dela, e não entra na comparação.
 */
function fimDepoisDoInicio(periodo: { inicio?: string; fim?: string }, ctx: z.core.$RefinementCtx) {
  const { inicio, fim } = periodo;
  if (inicio && fim && MES.test(inicio) && MES.test(fim) && fim < inicio)
    ctx.addIssue({ code: 'custom', path: ['fim'], message: `vem antes do início (${inicio})` });
}

/**
 * A chave que compara dois nomes (habilidade, tecnologia, emissor, grupo ou tema): Java e
 * JAVA, "Spring Boot" e "Spring  Boot", e o acento escrito de dois jeitos no Unicode (NFC e NFD) são o mesmo item.
 */
export function chaveDoNome(nome: string): string {
  return nome.normalize('NFC').replace(/\s+/g, ' ').toLocaleLowerCase('pt-BR');
}

/**
 * O prêmio (R-19). O nome do time não tem campo, porque a página não o mostra: o esquema estrito
 * recusa quem tentar escrevê-lo.
 */
const premio = z.strictObject({
  /** 1 vira "1º lugar" em português e "1st place" em inglês. */
  colocacao: inteiroMaiorQueZero,
  /** Continua a colocação no título, com a preposição: "no Evento", "na Maratona". */
  evento: textoNosDoisIdiomas,
  duracao: textoNosDoisIdiomas,
  valor: textoNosDoisIdiomas,
  frase: textoNosDoisIdiomas,
  link: linkSemRastro.optional(),
});

/** As posições dos nomes que já apareceram antes na lista. */
function repetidos(nomes: readonly string[]): number[] {
  const vistos = new Set<string>();
  return nomes.flatMap((nome, i) => {
    if (vistos.has(chaveDoNome(nome))) return [i];
    vistos.add(chaveDoNome(nome));
    return [];
  });
}

/**
 * Cada tecnologia aparece uma vez no projeto: a mesma não pode ser usada e planejada (R-03).
 */
function tecnologiasSemRepetir(
  {
    tecnologias = [],
    tecnologiasPlanejadas = [],
  }: Partial<Record<'tecnologias' | 'tecnologiasPlanejadas', string[]>>,
  ctx: z.core.$RefinementCtx,
) {
  const todas = [...tecnologias, ...tecnologiasPlanejadas];
  for (const i of repetidos(todas))
    ctx.addIssue({
      code: 'custom',
      path:
        i < tecnologias.length
          ? ['tecnologias', i]
          : ['tecnologiasPlanejadas', i - tecnologias.length],
      message: `"${todas[i] ?? ''}" já está nas tecnologias deste projeto`,
    });
}

/** As tecnologias do topo (R-01), cada uma uma vez. */
const tecnologiasDoTopo = z
  .array(texto)
  .min(1)
  .superRefine((nomes, ctx) => {
    for (const i of repetidos(nomes))
      ctx.addIssue({
        code: 'custom',
        path: [i],
        message: `"${nomes[i] ?? ''}" já está nesta lista`,
      });
  });

/**
 * O Ecossistema (R-37): os projetos por onde um pagamento passa, na ordem da lista. O nome e a
 * ilustração vêm do projeto; validar.ts confere que ele existe, e ecossistema.ts monta as paradas.
 */
const ecossistema = z.strictObject({
  /** Enquanto os projetos não conversam de verdade, a página diz que a ligação é planejada. */
  ligacao: z.enum(['planejada', 'pronta'], {
    error: (problema) =>
      problema.input === undefined
        ? 'diga "planejada" enquanto os projetos não conversam de verdade; "pronta", só depois'
        : undefined,
  }),
  paradas: z
    .array(
      z.strictObject({
        /** O id do projeto: o nome do arquivo dele, sem o .ts. */
        projeto: texto,
        /** O que o projeto faz com o pagamento. */
        frase: textoNosDoisIdiomas,
        /** O projeto do método com IA, que fica fora do caminho do pagamento. */
        metodo: z
          .literal(true, { error: seVeio('use metodo: true, ou apague a linha') })
          .optional(),
      }),
    )
    .min(1),
});

/** Um dos quatro bots: o nome e o que ele faz. */
const bot = z.strictObject({ nome: textoNosDoisIdiomas, funcao: textoNosDoisIdiomas });

/** O destaque é um trecho da mensagem e aparece nela uma vez só, para se saber qual marcar. */
function destaqueNaMensagem(
  secao: { mensagem: Record<'pt' | 'en', string>; destaque?: Record<'pt' | 'en', string> },
  ctx: z.core.$RefinementCtx,
) {
  const { mensagem, destaque } = secao;
  if (!destaque) return;
  for (const idioma of ['pt', 'en'] as const) {
    // O texto vazio já tem o erro dele.
    if (!mensagem[idioma] || !destaque[idioma]) continue;
    const onde = mensagem[idioma].indexOf(destaque[idioma]);
    if (onde >= 0 && !mensagem[idioma].includes(destaque[idioma], onde + 1)) continue;
    ctx.addIssue({
      code: 'custom',
      path: ['destaque', idioma],
      message:
        onde < 0
          ? `precisa ser um trecho da mensagem em ${idioma}, escrito igual`
          : `aparece mais de uma vez na mensagem em ${idioma}; escreva um trecho maior, que apareça uma vez só`,
    });
  }
}

/** Quem constrói (R-38): a mensagem, quem decide e os quatro bots, sempre os mesmos. */
const quemConstroi = z
  .strictObject({
    mensagem: corridoNosDoisIdiomas,
    /** O trecho da mensagem que ganha o destaque. */
    destaque: corridoNosDoisIdiomas.optional(),
    quemDecide: textoNosDoisIdiomas,
    bots: z.strictObject({ lead: bot, designer: bot, builder: bot, revisao: bot }),
  })
  .superRefine(destaqueNaMensagem);

export const esquemaDoSite = z.strictObject({
  exemplo,
  topo: z.strictObject({
    nome: texto,
    titulo: textoNosDoisIdiomas,
    nivel: textoNosDoisIdiomas,
    modalidade: textoNosDoisIdiomas,
    frase: textoCurto,
    foco: textoNosDoisIdiomas,
    /** A linha com cara de terminal, como "construo com Spring e React". */
    prompt: textoDoPrompt.optional(),
    tecnologias: tecnologiasDoTopo.optional(),
  }),
  // O que falta aqui some da página (R-19).
  sobreMim: z.strictObject({
    texto: textoDoSobreMim.optional(),
    softSkills: z.array(textoNosDoisIdiomas),
    premio: premio.optional(),
  }),
  // Sem e-mail, o site não vai ao ar (R-04).
  contato: z.strictObject({
    email: z.email({ error: seVeio('precisa ser um e-mail, como nome@example.com') }),
    linkedin: linkSemRastro.optional(),
    github: linkSemRastro.optional(),
  }),
  habilidades: z.strictObject({
    categorias: z.array(categoria),
  }),
  /** Sem ele, a seção some (R-37). */
  ecossistema: ecossistema.optional(),
  quemConstroi,
});

export const esquemaDoProjeto = z
  .strictObject({
    exemplo,
    titulo: textoNosDoisIdiomas,
    /** Uma frase curta: é o que a página diz do projeto. */
    resumo: textoCurto,
    /** Só as que o projeto usa de fato. */
    tecnologias: z.array(texto).min(1).optional(),
    /** As que ainda não estão no projeto: aparecem marcadas como "planejada". */
    tecnologiasPlanejadas: z.array(texto).min(1).optional(),
    estado: z.enum(['em-inicio', 'em-construcao', 'concluido', 'arquivado']),
    destaque: z.boolean().optional(),
    /**
     * Nicho financeiro (R-03): o projeto marcado vem primeiro entre os destaques e entra na conta
     * da frase da abertura.
     */
    financas: z.boolean().optional(),
    /** Sem ela, a página mostra só o disco de cor. */
    ilustracao: z.enum(ILUSTRACOES).optional(),
    inicio: mes.optional(),
    fim: mes.optional(),
    repositorio: linkSemRastro.optional(),
    demonstracao: linkDaDemonstracao.optional(),
    /** O cliente do trabalho de freelance, só com a autorização. */
    cliente: nomeAutorizado.optional(),
  })
  .superRefine(fimDepoisDoInicio)
  .superRefine(tecnologiasSemRepetir);

/** A marca de atual é só para quem não tem data: com o início e sem o fim, aparece o mês dele. */
function atualSemDatas(
  experiencia: { atual?: unknown; inicio?: unknown; fim?: unknown },
  ctx: z.core.$RefinementCtx,
) {
  const { atual, inicio, fim } = experiencia;
  if (atual === true && (inicio !== undefined || fim !== undefined))
    ctx.addIssue({
      code: 'custom',
      path: ['atual'],
      message:
        'só vale sem inicio e sem fim; apague esta linha, e a página mostra o mês do inicio ("desde março de 2026"), ou apague as datas, e ela mostra só "atual"',
    });
}

export const esquemaDaExperiencia = z
  .strictObject({
    exemplo,
    papel: textoNosDoisIdiomas,
    area: z.enum(['desenvolvimento', 'suporte']),
    vinculo: z.enum(['freelance', 'clt']).optional(),
    /** A empresa ou o cliente, só com a autorização. */
    empresa: nomeAutorizado.optional(),
    inicio: mes.optional(),
    fim: mes.optional(),
    /** O trabalho atual sem a data de início (R-05): no lugar do período aparece só "atual". */
    atual: z.literal(true, { error: seVeio('use atual: true, ou apague a linha') }).optional(),
    /** O que a pessoa faz ou fez, em frases curtas (R-05). */
    itens: z.array(textoCurto).min(1).max(4, { error: 'precisa ter até 4 itens' }),
  })
  .superRefine(fimDepoisDoInicio)
  .superRefine(atualSemDatas);

export const esquemaDaHabilidade = z.strictObject({
  exemplo,
  nome: texto,
  /** O id de uma categoria de habilidades.categorias, em site.ts. */
  categoria: texto,
  /** A posição do item dentro da categoria: 1 vem primeiro. */
  ordem: inteiroMaiorQueZero,
});

export const esquemaDaCertificacao = z.strictObject({
  exemplo,
  nome: textoNosDoisIdiomas,
  emissor: texto,
  /** As horas somam por emissor; sem elas, a página mostra só o emissor. */
  horas: inteiroMaiorQueZero.optional(),
  /** Os temas em grupos com nome: a página mostra uma fita por grupo (R-19). */
  grupos: z
    .array(
      z.strictObject({ nome: textoNosDoisIdiomas, temas: z.array(textoNosDoisIdiomas).min(1) }),
    )
    .min(1),
  /** Opcional: a pessoa pode ter só o total por emissor. */
  concluidaEm: mes.optional(),
  link: linkSemRastro.optional(),
});

// O que se escreve em cada arquivo. Os arquivos de conteudo/ usam com `satisfies`, para o
// editor avisar do erro antes do build.
export type ArquivoDoSite = z.input<typeof esquemaDoSite>;
export type ArquivoDeProjeto = z.input<typeof esquemaDoProjeto>;
export type ArquivoDeExperiencia = z.input<typeof esquemaDaExperiencia>;
export type ArquivoDeHabilidade = z.input<typeof esquemaDaHabilidade>;
export type ArquivoDeCertificacao = z.input<typeof esquemaDaCertificacao>;

// O que as páginas recebem: o item validado, com o id que vem do nome do arquivo.
type ComId<T> = Readonly<T & { id: string }>;
export type Site = Readonly<z.output<typeof esquemaDoSite>>;
export type Projeto = ComId<z.output<typeof esquemaDoProjeto>>;
export type Experiencia = ComId<z.output<typeof esquemaDaExperiencia>>;
export type Habilidade = ComId<z.output<typeof esquemaDaHabilidade>>;
export type Certificacao = ComId<z.output<typeof esquemaDaCertificacao>>;
export type Premio = NonNullable<Site['sobreMim']['premio']>;
export type Categoria = Site['habilidades']['categorias'][number];

export interface Conteudo {
  readonly site: Site;
  readonly projetos: readonly Projeto[];
  readonly experiencias: readonly Experiencia[];
  readonly habilidades: readonly Habilidade[];
  readonly certificacoes: readonly Certificacao[];
}
