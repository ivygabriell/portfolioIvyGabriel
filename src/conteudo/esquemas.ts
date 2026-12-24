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

/** O texto curto nos dois idiomas: até 90 caracteres em cada um. */
const ate90 = texto.max(90, { error: 'precisa ter até 90 caracteres' });
const textoCurto = z.strictObject({ pt: ate90, en: ate90 });

/** O texto do sobre mim: até 400 caracteres (R-19). */
const ate400 = texto.max(400, { error: 'precisa ter até 400 caracteres' });
const textoDoSobreMim = z.strictObject({ pt: ate400, en: ate400 });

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
 * Os ícones desenhados para as categorias de habilidades (design-system.md, 2A). Sem ícone, a
 * categoria usa um neutro.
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
export type Icone = (typeof ICONES)[number];

/**
 * Uma categoria de habilidades. A marcada com rede: true vira o módulo escuro, com os itens
 * ligados em rede (2A); só uma pode ter a marca, e validar.ts acusa a segunda.
 */
const categoria = z.strictObject({
  id: idDeCategoria,
  nome: textoNosDoisIdiomas,
  icone: z.enum(ICONES).optional(),
  rede: z.literal(true, { error: seVeio('use rede: true, ou apague a linha') }).optional(),
});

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
 * A chave que compara dois nomes (habilidade, tecnologia, emissor ou tema): Java e JAVA, "Spring Boot" e "Spring  Boot",
 * e o acento escrito de dois jeitos no Unicode (NFC e NFD) são o mesmo item.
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

/** O projeto diz pelo menos o problema ou o que a pessoa fez (R-03); os dois podem vir juntos. */
function problemaOuOQueFiz(
  projeto: { problema?: unknown; oQueFiz?: unknown },
  ctx: z.core.$RefinementCtx,
) {
  if (projeto.problema === undefined && projeto.oQueFiz === undefined)
    ctx.addIssue({
      code: 'custom',
      path: ['problema'],
      message: 'escreva este campo ou o oQueFiz, pelo menos um dos dois',
    });
}

/**
 * Cada tecnologia aparece uma vez no projeto: a mesma não pode ser usada e planejada (R-03).
 */
function tecnologiasSemRepetir(
  projeto: { tecnologias?: string[]; tecnologiasPlanejadas?: string[] },
  ctx: z.core.$RefinementCtx,
) {
  const vistas = new Set<string>();
  for (const lista of ['tecnologias', 'tecnologiasPlanejadas'] as const)
    projeto[lista]?.forEach((nome, i) => {
      if (vistas.has(chaveDoNome(nome)))
        ctx.addIssue({
          code: 'custom',
          path: [lista, i],
          message: `"${nome}" já está nas tecnologias deste projeto`,
        });
      vistas.add(chaveDoNome(nome));
    });
}

export const esquemaDoSite = z.strictObject({
  exemplo,
  topo: z.strictObject({
    nome: texto,
    titulo: textoNosDoisIdiomas,
    nivel: textoNosDoisIdiomas,
    modalidade: textoNosDoisIdiomas,
    frase: textoNosDoisIdiomas,
    foco: textoNosDoisIdiomas,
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
});

export const esquemaDoProjeto = z
  .strictObject({
    exemplo,
    titulo: textoNosDoisIdiomas,
    /** Pelo menos um dos dois (problemaOuOQueFiz). O que falta some da página. */
    problema: textoNosDoisIdiomas.optional(),
    oQueFiz: textoNosDoisIdiomas.optional(),
    decisao: textoNosDoisIdiomas.optional(),
    aprendizado: textoNosDoisIdiomas.optional(),
    /** Só as que o projeto usa de fato. */
    tecnologias: z.array(texto).min(1).optional(),
    /** As que ainda não estão no projeto: aparecem marcadas como "planejada". */
    tecnologiasPlanejadas: z.array(texto).min(1).optional(),
    estado: z.enum(['em-construcao', 'concluido', 'arquivado']),
    destaque: z.boolean().optional(),
    /**
     * Nicho financeiro (R-03): a linha que diz que problema de finanças o projeto resolve. A
     * presença dela marca o projeto como de finanças, que vem primeiro entre os destaques.
     */
    financas: textoNosDoisIdiomas.optional(),
    inicio: mes.optional(),
    fim: mes.optional(),
    repositorio: linkSemRastro.optional(),
    demonstracao: linkDaDemonstracao.optional(),
    feitoComIa: textoNosDoisIdiomas.optional(),
    /** O cliente do trabalho de freelance, só com a autorização. */
    cliente: nomeAutorizado.optional(),
  })
  .superRefine(fimDepoisDoInicio)
  .superRefine(problemaOuOQueFiz)
  .superRefine(tecnologiasSemRepetir);

/** A marca de atual é só para quem não tem data: com o início e sem o fim, "atual" já aparece. */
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
        'só vale sem inicio e sem fim; apague esta linha (com inicio e sem fim, a página já mostra "atual")',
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
  temas: z.array(textoNosDoisIdiomas).min(1),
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
