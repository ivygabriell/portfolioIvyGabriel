// A regra que escreve o registro do desenho (processo/telas/tokens.json, exportado do
// Penpot e do FigCraft) em valores de CSS, no formato que o scripts/tokens.mjs lê. O teste
// ao lado confere que o src/estilos/tokens.json é o resultado dela.
//
// O registro tem três conjuntos: primitivos, semantico/claro e movimento. Os nomes viram
// um mapa só, como no CSS: --cor-tinta-900, --texto-principal, --duracao-nome.
//
// Quando o desenho muda, grave de novo o src/estilos/tokens.json e depois rode o npm run tokens:
//   node --input-type=module -e "import { readFileSync, writeFileSync } from 'node:fs';
//     import { tokensDoCodigo } from './src/estilos/tokens-do-desenho.ts';
//     const desenho = JSON.parse(readFileSync('processo/telas/tokens.json', 'utf8'));
//     writeFileSync('src/estilos/tokens.json',
//       JSON.stringify(tokensDoCodigo(desenho), null, 2) + '\n');"

/** Um token do formato DTCG: https://www.designtokens.org/tr/drafts/format/ */
interface Token {
  readonly $type: string;
  readonly $value: string | number;
}

type Grupo = { readonly [nome: string]: Grupo | Token };

const ehToken = (valor: unknown): valor is { $type: unknown; $value: unknown } =>
  typeof valor === 'object' && valor !== null && '$value' in valor;

// O tamanho de letra base do navegador, de que o rem parte.
const LETRA_BASE = 16;

/** Uma medida do desenho, que vem em px sem a unidade. */
function medida(nome: string, valor: unknown): number {
  const numero = Number(valor);
  if (typeof valor !== 'string' || valor.trim() === '' || !Number.isFinite(numero))
    throw new Error(`${nome}: a medida "${String(valor)}" não é um número.`);
  return numero;
}

const emPx = (nome: string, valor: unknown): Token => ({
  $type: 'dimension',
  $value: `${medida(nome, valor)}px`,
});

// Cada tipo do desenho e o valor de CSS dele (Estratégia como mapa).
const CONVERTER: Readonly<
  Record<string, (nome: string, valor: unknown, nomes: ReadonlySet<string>) => Token>
> = {
  color: (nome, valor, nomes) => ({ $type: 'color', $value: corOuReferencia(nome, valor, nomes) }),
  spacing: emPx,
  borderRadius: emPx,
  borderWidth: emPx,
  // O teto do nome fica em px: a regra fluida dele é em px e vw ("O nome é fluido").
  fontSizes: (nome, valor) =>
    nome.startsWith('tamanho.nome.')
      ? emPx(nome, valor)
      : { $type: 'dimension', $value: `${medida(nome, valor) / LETRA_BASE}rem` },
  fontFamilies: (nome, valor) => {
    if (!Array.isArray(valor) || typeof valor[0] !== 'string')
      throw new Error(`${nome}: a família precisa ser uma lista de nomes.`);
    return { $type: 'fontFamily', $value: `'${valor[0]}', system-ui, sans-serif` };
  },
  fontWeights: (nome, valor) => ({ $type: 'fontWeight', $value: medida(nome, valor) }),
  cubicBezier: (nome, valor) => {
    if (!Array.isArray(valor) || valor.length !== 4 || !valor.every(Number.isFinite))
      throw new Error(`${nome}: a curva precisa de quatro números.`);
    return { $type: 'cubicBezier', $value: `cubic-bezier(${valor.join(', ')})` };
  },
  duration: (nome, valor) => {
    if (typeof valor !== 'string' || !/^\d+ms$/.test(valor))
      throw new Error(`${nome}: a duração precisa ser em ms.`);
    return { $type: 'duration', $value: valor };
  },
  number: (nome, valor) => {
    if (typeof valor !== 'number') throw new Error(`${nome}: o valor precisa ser um número.`);
    return { $type: 'number', $value: valor };
  },
};

/** A cor em minúsculas, ou a referência {cor.tinta.900} como a propriedade do primitivo. */
function corOuReferencia(nome: string, valor: unknown, nomes: ReadonlySet<string>): string {
  if (typeof valor !== 'string') throw new Error(`${nome}: a cor precisa ser um texto.`);
  const referencia = /^\{([\w.-]+)\}$/.exec(valor)?.[1];
  // O Prettier escreve as cores do CSS em minúsculas; o tokens.css gerado também.
  if (referencia === undefined) return valor.toLowerCase();
  if (!nomes.has(referencia))
    throw new Error(`${nome}: a referência ${valor} não aponta para nenhum token.`);
  return `var(--${referencia.replaceAll('.', '-')})`;
}

/** Cada token de um conjunto, pelo nome com pontos. */
function listar(grupo: unknown, caminho: string[]): Array<[string, unknown, unknown]> {
  if (ehToken(grupo)) return [[caminho.join('.'), grupo.$type, grupo.$value]];
  if (typeof grupo !== 'object' || grupo === null)
    throw new Error(`${caminho.join('.')}: um token é um objeto com $value.`);
  return Object.entries(grupo)
    .filter(([chave]) => !chave.startsWith('$'))
    .flatMap(([chave, filho]) => listar(filho, [...caminho, chave]));
}

/**
 * Põe um token no lugar dele, criando os grupos do caminho. Recusa o nome que é token num
 * conjunto e grupo no outro (cor.x e cor.x.y): um dos dois sumiria do CSS sem aviso.
 */
function guardar(raiz: Record<string, unknown>, nome: string, token: Token): void {
  const partes = nome.split('.');
  const ultima = partes.pop() ?? '';
  let grupo = raiz;
  for (const parte of partes) {
    if (!Object.hasOwn(grupo, parte)) grupo[parte] = {};
    if (ehToken(grupo[parte])) throw new Error(`${nome}: uma parte do nome já é um token.`);
    grupo = grupo[parte] as Record<string, unknown>;
  }
  if (Object.hasOwn(grupo, ultima)) throw new Error(`${nome}: o nome já é um grupo de tokens.`);
  grupo[ultima] = token;
}

/**
 * O registro do desenho em valores de CSS. Falha com o nome do token quando um valor não
 * segue a regra, quando uma referência não acha o token ou quando dois conjuntos usam o
 * mesmo nome.
 */
export function tokensDoCodigo(desenho: unknown): Grupo {
  if (typeof desenho !== 'object' || desenho === null)
    throw new Error('o registro do desenho precisa ser um objeto.');
  const tokens = Object.entries(desenho)
    .filter(([conjunto]) => !conjunto.startsWith('$'))
    .flatMap(([, conjunto]) => listar(conjunto, []));

  const nomes = new Set<string>();
  for (const [nome] of tokens) {
    if (nomes.has(nome)) throw new Error(`${nome}: o nome aparece em dois conjuntos.`);
    nomes.add(nome);
  }

  const codigo: Record<string, unknown> = {};
  for (const [nome, tipo, valor] of tokens) {
    const converter =
      typeof tipo === 'string' && Object.hasOwn(CONVERTER, tipo) ? CONVERTER[tipo] : undefined;
    if (!converter) throw new Error(`${nome}: o tipo ${String(tipo)} não tem regra de conversão.`);
    guardar(codigo, nome, converter(nome, valor, nomes));
  }
  return codigo as Grupo;
}
