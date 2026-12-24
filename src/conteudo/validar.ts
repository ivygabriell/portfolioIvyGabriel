// Confere o conteúdo lido dos arquivos (R-04) e devolve o resultado, em vez de lançar erro:
// ou o conteúdo pronto para as páginas, já na ordem delas (R-03, R-05 e R-11), ou a lista de todos
// os problemas, cada um com o arquivo e o campo. Função pura: quem lê os arquivos é o ler.ts.
import { z } from 'zod';
import {
  chaveDoNome,
  esquemaDaCertificacao,
  esquemaDaExperiencia,
  esquemaDaHabilidade,
  esquemaDoProjeto,
  esquemaDoSite,
  ID,
  type Conteudo,
  type Experiencia,
  type Habilidade,
  type Projeto,
  type Site,
} from './esquemas';

/** Um arquivo da pasta do conteúdo: o caminho dentro dela e o export default. */
export interface ArquivoLido {
  readonly caminho: string;
  readonly dados: unknown;
}

/** Padrão "tipo de resultado": o chamador decide o que fazer com os erros. */
export type Resultado<T> =
  | { readonly ok: true; readonly valor: T }
  | { readonly ok: false; readonly erros: readonly string[] };

type Pasta = 'projetos' | 'experiencias' | 'habilidades' | 'certificacoes';

const ITEM = /^(projetos|experiencias|habilidades|certificacoes)\/([^/]+)\.ts$/;
const FORA_DO_LUGAR =
  'fora do lugar: o conteúdo fica em site.ts e em projetos/, experiencias/, habilidades/ e certificacoes/, um arquivo .ts por item';
const ID_INVALIDO =
  'o nome do arquivo é o id do item: use só letras minúsculas, números e hífen, como loja-virtual.ts';

// Os nomes dos tipos do Zod em português.
const TIPOS: Partial<Record<string, string>> = {
  string: 'texto, entre aspas',
  number: 'um número',
  int: 'um número inteiro',
  boolean: 'true ou false',
  array: 'uma lista, entre [ ]',
  object: 'um objeto, entre { }',
};

/**
 * As mensagens do Zod em português, para quem edita o conteúdo. As mensagens próprias de
 * esquemas.ts (link, mês, dia, e-mail, números, id de categoria e autorização) vêm antes deste
 * mapa.
 * https://zod.dev/error-customization#per-parse-error-customization
 */
function emPortugues(problema: z.core.$ZodRawIssue): string | undefined {
  if (problema.input === undefined) return 'obrigatório, e está faltando';
  switch (problema.code) {
    case 'too_small':
      return problema.origin === 'array' ? 'precisa de pelo menos um item' : 'está vazio';
    case 'invalid_type':
      return `precisa ser ${TIPOS[problema.expected] ?? problema.expected}`;
    case 'invalid_value':
      return `precisa ser um destes: ${problema.values.map((valor) => JSON.stringify(valor)).join(', ')}`;
    case 'unrecognized_keys':
      return `campo que não existe: ${problema.keys.map((chave) => `"${chave}"`).join(', ')}`;
    default:
      return undefined;
  }
}

/** O caminho do campo como se escreve: contato.email, temas[1].en. */
function campo(caminho: readonly PropertyKey[]): string {
  return caminho
    .map((parte, i) =>
      typeof parte === 'number' ? `[${parte}]` : `${i > 0 ? '.' : ''}${String(parte)}`,
    )
    .join('');
}

/** Valida um arquivo com o esquema dele. Os erros já vêm com o arquivo e o campo. */
function validarArquivo<T>(esquema: z.ZodType<T>, arquivo: string, dados: unknown): Resultado<T> {
  if (dados === undefined)
    return { ok: false, erros: [`${arquivo}: o arquivo precisa ter um export default com o item`] };
  const resultado = esquema.safeParse(dados, { error: emPortugues });
  if (resultado.success) return { ok: true, valor: resultado.data };
  return {
    ok: false,
    erros: resultado.error.issues.map(({ path, message }) =>
      path.length > 0 ? `${arquivo}: ${campo(path)}: ${message}` : `${arquivo}: ${message}`,
    ),
  };
}

/**
 * O arquivo está onde o conteúdo fica: é o site.ts, ou um item com um nome que serve de id.
 * O ler.ts só executa os arquivos que passam aqui.
 */
export function estaNoLugar(caminho: string): boolean {
  const [, tipo, id = ''] = ITEM.exec(caminho) ?? [];
  return caminho === 'site.ts' || (tipo !== undefined && ID.test(id));
}

/** Um arquivo de item, já com o id tirado do nome. */
interface ItemLido {
  readonly arquivo: string;
  readonly id: string;
  readonly dados: unknown;
}

/** Os itens válidos de uma pasta, cada um com o id do nome do arquivo. */
function validarPasta<T>(
  esquema: z.ZodType<T>,
  arquivos: readonly ItemLido[],
  erros: string[],
): Array<T & { id: string }> {
  return arquivos.flatMap(({ arquivo, id, dados }) => {
    const resultado = validarArquivo(esquema, arquivo, dados);
    if (resultado.ok) return [{ ...resultado.valor, id }];
    erros.push(...resultado.erros);
    return [];
  });
}

/** As categorias repetidas de site.ts. */
function categoriasRepetidas(site: Site, arquivo: string): string[] {
  const vistas = new Set<string>();
  return site.habilidades.categorias.flatMap(({ id }, i) => {
    if (!vistas.has(id)) {
      vistas.add(id);
      return [];
    }
    return [`${arquivo}: habilidades.categorias[${i}].id: "${id}" já é o id de outra categoria`];
  });
}

/** A segunda categoria com rede: a página mostra uma rede só (2A). */
function redesDemais(site: Site, arquivo: string): string[] {
  const [primeira, ...outras] = site.habilidades.categorias.flatMap((categoria, i) =>
    categoria.rede ? [{ id: categoria.id, i }] : [],
  );
  return outras.map(
    ({ i }) =>
      `${arquivo}: habilidades.categorias[${i}].rede: só uma categoria pode ter rede: true, e "${primeira?.id ?? ''}" já tem`,
  );
}

/**
 * As paradas do Ecossistema (R-37): cada uma é um projeto que existe, sem repetir, e só uma é a do
 * método. O projeto que existe com erro já tem o erro dele, e por isso vale o id do arquivo.
 */
function paradasErradas(
  site: Site,
  arquivo: string,
  pasta: string,
  projetos: readonly ItemLido[],
): string[] {
  const existentes = new Set(projetos.map(({ id }) => id));
  const vistos = new Set<string>();
  let doMetodo: string | undefined;
  return (site.ecossistema?.paradas ?? []).flatMap(({ projeto, metodo }, i) => {
    const parada = `${arquivo}: ecossistema.paradas[${i}]`;
    const erros: string[] = [];
    if (!existentes.has(projeto))
      erros.push(
        `${parada}.projeto: "${projeto}" não existe em ${pasta}/projetos/; use o nome do arquivo do projeto, sem o .ts, ou apague esta parada`,
      );
    else if (vistos.has(projeto)) erros.push(`${parada}.projeto: "${projeto}" já é outra parada`);
    vistos.add(projeto);
    if (metodo && doMetodo)
      erros.push(`${parada}.metodo: só uma parada pode ter metodo: true, e "${doMetodo}" já tem`);
    if (metodo) doMetodo ??= projeto;
    return erros;
  });
}

/** O caminho do arquivo de uma habilidade, como aparece nos erros. */
function arquivoDaHabilidade(pasta: string, id: string): string {
  return `${pasta}/habilidades/${id}.ts`;
}

/**
 * Na mesma categoria, a ordem ou o nome repetidos (R-11). Não depende do site.ts, e por isso
 * aparece junto com os erros dele. Entre dois repetidos, o erro fica no que vem depois na
 * página, o de ordem maior.
 */
function repetidasNaCategoria(pasta: string, habilidades: readonly Habilidade[]): string[] {
  const arquivo = (id: string) => arquivoDaHabilidade(pasta, id);
  const erros: string[] = [];
  // Uma chave por categoria: "back-end 1" para a ordem, "back-end java" para o nome.
  const ordens = new Map<string, string>();
  const nomes = new Map<string, string>();
  for (const { id, categoria, ordem, nome } of [...habilidades].sort((a, b) => a.ordem - b.ordem)) {
    const mesmaOrdem = ordens.get(`${categoria} ${ordem}`);
    if (mesmaOrdem)
      erros.push(
        `${arquivo(id)}: ordem: ${ordem} já é a ordem de ${arquivo(mesmaOrdem)}, na categoria "${categoria}"`,
      );
    else ordens.set(`${categoria} ${ordem}`, id);
    const chave = `${categoria} ${chaveDoNome(nome)}`;
    const mesmoNome = nomes.get(chave);
    if (mesmoNome)
      erros.push(
        `${arquivo(id)}: nome: "${nome}" já está na categoria "${categoria}", em ${arquivo(mesmoNome)}`,
      );
    else nomes.set(chave, id);
  }
  return erros;
}

/**
 * As habilidades na ordem da página (R-11): a das categorias de site.ts e, dentro de cada
 * uma, a do campo ordem. Acusa a categoria que não existe.
 */
function ordenarHabilidades(
  pasta: string,
  site: Site,
  habilidades: readonly Habilidade[],
  erros: string[],
): Habilidade[] {
  const posicao = new Map(site.habilidades.categorias.map(({ id }, i) => [id, i]));
  for (const { id, categoria } of habilidades)
    if (!posicao.has(categoria))
      erros.push(
        `${arquivoDaHabilidade(pasta, id)}: categoria: "${categoria}" não existe em ${pasta}/site.ts (habilidades.categorias)`,
      );
  // A categoria que não existe já deu erro, e o conteúdo não vai às páginas: o 0 só evita NaN.
  return [...habilidades].sort(
    (a, b) =>
      (posicao.get(a.categoria) ?? 0) - (posicao.get(b.categoria) ?? 0) || a.ordem - b.ordem,
  );
}

/** O mês de quem não tem fim: depois de qualquer AAAA-MM, como texto. */
const EM_ANDAMENTO = '9999-99';
/** Do maior para o menor; o AAAA-MM ordena certo como texto. */
const maisNovoAntes = (a: string, b: string) => (a === b ? 0 : a < b ? 1 : -1);
// O título com as regras do português (Álbum antes de Banco), igual em qualquer máquina.
const titulos = new Intl.Collator('pt-BR');

/** O projeto de finanças antes do que não é. */
const financasAntes = (a: Projeto, b: Projeto) =>
  Number(b.financas ?? false) - Number(a.financas ?? false);

/**
 * A ordem dos projetos na página (R-03): destaques primeiro e, entre eles, os de finanças;
 * depois, os que têm início antes dos que não têm; o mais recente pelo fim (sem fim, em andamento,
 * vem antes); com o mesmo fim, o início mais novo; e, por último, o título em português, para a
 * ordem ser a mesma nas duas páginas.
 */
function antesNaPagina(a: Projeto, b: Projeto): number {
  return (
    Number(b.destaque ?? false) - Number(a.destaque ?? false) ||
    // Aqui os dois são destaques, ou nenhum é; o nicho só conta entre os destaques.
    (a.destaque ? financasAntes(a, b) : 0) ||
    Number(b.inicio !== undefined) - Number(a.inicio !== undefined) ||
    maisNovoAntes(a.fim ?? EM_ANDAMENTO, b.fim ?? EM_ANDAMENTO) ||
    // Aqui os dois têm início, ou nenhum tem.
    maisNovoAntes(a.inicio ?? '', b.inicio ?? '') ||
    titulos.compare(a.titulo.pt, b.titulo.pt)
  );
}

/** O fim que ordena: sem data nenhuma e sem a marca de atual, não se sabe, e vai para o fim. */
const fimQueOrdena = ({ inicio, fim, atual }: Experiencia) =>
  fim ?? (inicio || atual ? EM_ANDAMENTO : '');

/**
 * A ordem das experiências na página (R-05): desenvolvimento antes de suporte; em cada área, a mais
 * recente pelo fim (a que ainda corre vem antes); com o mesmo fim, o início mais novo; e, por
 * último, o papel em português, para a ordem ser a mesma nas duas páginas.
 */
function experienciaAntesNaPagina(a: Experiencia, b: Experiencia): number {
  return (
    Number(b.area === 'desenvolvimento') - Number(a.area === 'desenvolvimento') ||
    maisNovoAntes(fimQueOrdena(a), fimQueOrdena(b)) ||
    maisNovoAntes(a.inicio ?? '', b.inicio ?? '') ||
    titulos.compare(a.papel.pt, b.papel.pt)
  );
}

export function validarConteudo(
  pasta: string,
  arquivos: readonly ArquivoLido[],
): Resultado<Conteudo> {
  const erros: string[] = [];
  const porPasta: Record<Pasta, ItemLido[]> = {
    projetos: [],
    experiencias: [],
    habilidades: [],
    certificacoes: [],
  };
  const arquivoDoSite = `${pasta}/site.ts`;
  let dadosDoSite: { dados: unknown } | undefined;

  // Separa os arquivos por pasta, em ordem, e acusa o que está fora do lugar.
  // A mesma ordem do ler.ts, que não depende do idioma da máquina.
  const emOrdem = [...arquivos].sort((a, b) => (a.caminho < b.caminho ? -1 : 1));
  for (const { caminho, dados } of emOrdem) {
    const arquivo = `${pasta}/${caminho}`;
    const [, tipo, id = ''] = ITEM.exec(caminho) ?? [];
    if (caminho === 'site.ts') dadosDoSite = { dados };
    else if (!tipo) erros.push(`${arquivo}: ${FORA_DO_LUGAR}`);
    else if (!ID.test(id)) erros.push(`${arquivo}: ${ID_INVALIDO}`);
    // O ITEM só casa com o nome de uma das pastas.
    else porPasta[tipo as Pasta].push({ arquivo, id, dados });
  }

  const site = dadosDoSite && validarArquivo(esquemaDoSite, arquivoDoSite, dadosDoSite.dados);
  if (!site) erros.push(`${arquivoDoSite}: o arquivo está faltando`);
  else if (!site.ok) erros.push(...site.erros);
  const conteudo = {
    projetos: validarPasta(esquemaDoProjeto, porPasta.projetos, erros),
    experiencias: validarPasta(esquemaDaExperiencia, porPasta.experiencias, erros),
    habilidades: validarPasta(esquemaDaHabilidade, porPasta.habilidades, erros),
    certificacoes: validarPasta(esquemaDaCertificacao, porPasta.certificacoes, erros),
  };

  erros.push(...repetidasNaCategoria(pasta, conteudo.habilidades));
  // As ligações com o site.ts só se conferem com ele válido.
  if (!site?.ok) return { ok: false, erros: erros.sort() };
  erros.push(...categoriasRepetidas(site.valor, arquivoDoSite));
  erros.push(...redesDemais(site.valor, arquivoDoSite));
  erros.push(...paradasErradas(site.valor, arquivoDoSite, pasta, porPasta.projetos));
  const habilidades = ordenarHabilidades(pasta, site.valor, conteudo.habilidades, erros);

  if (erros.length > 0) return { ok: false, erros: erros.sort() };
  const projetos = [...conteudo.projetos].sort(antesNaPagina);
  const experiencias = [...conteudo.experiencias].sort(experienciaAntesNaPagina);
  return {
    ok: true,
    valor: { site: site.valor, ...conteudo, projetos, experiencias, habilidades },
  };
}

const EXEMPLO =
  'exemplo: conteúdo de exemplo não vai para a produção; troque pelo real e apague a linha "exemplo: true"';

/** Na produção, nenhum arquivo marcado como exemplo (CONSTRAINTS.md, "Ambiente explícito"). */
export function semExemplos(pasta: string, conteudo: Conteudo): Resultado<Conteudo> {
  const { site, ...itens } = conteudo;
  const marcados = Object.entries(itens).flatMap(([tipo, lista]) =>
    lista.filter((item) => item.exemplo).map(({ id }) => `${pasta}/${tipo}/${id}.ts`),
  );
  if (site.exemplo) marcados.push(`${pasta}/site.ts`);
  if (marcados.length === 0) return { ok: true, valor: conteudo };
  return { ok: false, erros: marcados.sort().map((arquivo) => `${arquivo}: ${EXEMPLO}`) };
}
