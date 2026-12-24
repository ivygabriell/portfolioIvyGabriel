// A porta única para o conteúdo (padrão Fachada): escolhe a pasta, lê os arquivos, valida e,
// na produção, barra o exemplo. É a borda com o sistema de arquivos; a regra fica em
// validar.ts. Toda função devolve um Resultado para os erros do conteúdo; só um erro do
// sistema de arquivos (como falta de permissão) ainda lança.
import { readdirSync, realpathSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Conteudo } from './esquemas';
import {
  estaNoLugar,
  semExemplos,
  validarConteudo,
  type ArquivoLido,
  type Resultado,
} from './validar';

const PADRAO = 'conteudo';

// Segmentos de letras, números, hífen e sublinhado, separados por uma barra. Sem ponto, não
// há "..", nem pasta escondida; sem "/" ou "\" no começo, não há caminho absoluto.
const PASTA = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;

/**
 * Se o caminho real `filho` fica dentro do caminho real `pai`, sem ser o próprio pai. O
 * caminho absoluto só aparece no Windows, entre discos diferentes.
 */
function dentroDe(pai: string, filho: string): boolean {
  const caminho = relative(pai, filho);
  return caminho !== '' && caminho.split(sep)[0] !== '..' && !isAbsolute(caminho);
}

/**
 * A pasta do conteúdo, pela variável CONTEUDO: só uma pasta que existe dentro do repositório.
 * A variável vira caminho de arquivo, e por isso é conferida como entrada não confiável.
 */
export function pastaDoConteudo(raiz: string, valor: string | undefined): Resultado<string> {
  const pasta = (valor || PADRAO).replace(/\/$/, '');
  if (!PASTA.test(pasta))
    return {
      ok: false,
      erros: [
        `CONTEUDO precisa ser uma pasta dentro do repositório, como tests/fixtures/conteudo (só letras, números, hífen, sublinhado e barra, sem ".." nem caminho absoluto); veio "${valor}".`,
      ],
    };
  const caminho = join(raiz, pasta);
  if (!statSync(caminho, { throwIfNoEntry: false })?.isDirectory())
    return { ok: false, erros: [`CONTEUDO: a pasta "${pasta}" não existe em ${raiz}.`] };
  // Um link simbólico no meio do caminho poderia levar a pasta para fora do repositório.
  if (!dentroDe(realpathSync(raiz), realpathSync(caminho)))
    return { ok: false, erros: [`CONTEUDO: a pasta "${pasta}" leva para fora do repositório.`] };
  return { ok: true, valor: pasta };
}

/**
 * Os arquivos da pasta e das subpastas, sem os que começam com ponto (como o .DS_Store do
 * Finder). Um link simbólico vai para a lista dos links, e não se entra nele.
 */
function listar(pasta: string, dentro = ''): { arquivos: string[]; links: string[] } {
  const arquivos: string[] = [];
  const links: string[] = [];
  for (const entrada of readdirSync(join(pasta, dentro), { withFileTypes: true })) {
    if (entrada.name.startsWith('.')) continue;
    const caminho = dentro ? `${dentro}/${entrada.name}` : entrada.name;
    if (entrada.isSymbolicLink()) links.push(caminho);
    else if (entrada.isDirectory()) {
      const subpasta = listar(pasta, caminho);
      arquivos.push(...subpasta.arquivos);
      links.push(...subpasta.links);
    } else arquivos.push(caminho);
  }
  return { arquivos: arquivos.sort(), links: links.sort() };
}

/**
 * Por que o arquivo não abriu. O erro de escrita vem do Node em inglês, com a linha só no stack:
 * aqui ele diz a linha e o que conferir. Uma vírgula ou uma aspa a menos é um SyntaxError, e uma
 * palavra sem aspas é um ReferenceError.
 */
export function motivoDe(erro: unknown): string {
  if (!(erro instanceof Error)) return String(erro);
  if (erro.name === 'ReferenceError') {
    const linha = /\.ts:(\d+):\d+/.exec(erro.stack ?? '')?.[1];
    return `confira ${linha ? `a linha ${linha}` : 'o arquivo'}: falta pôr uma palavra entre aspas, ou ela é um true ou false com maiúscula (${erro.message})`;
  }
  if (erro.name !== 'SyntaxError') return erro.message;
  const linha = /^.*:(\d+)\n/.exec(erro.stack ?? '')?.[1];
  const onde = linha ? `confira a linha ${linha} e a anterior` : 'confira o arquivo';
  return `${onde}: pode faltar uma vírgula ou uma aspa, e o texto com apóstrofo, como I'm, vai entre aspas duplas (${erro.message})`;
}

/**
 * O export default de cada arquivo da pasta, com o caminho dentro dela. Os arquivos são
 * código: o Node tira os tipos do .ts e os executa ao importar. Por isso, primeiro se confere
 * a pasta inteira, e só os arquivos no lugar são importados; o resto vai sem dados, e a
 * validação acusa o lugar.
 * https://nodejs.org/api/typescript.html#type-stripping
 */
export async function lerPasta(raiz: string, pasta: string): Promise<Resultado<ArquivoLido[]>> {
  const { arquivos, links } = listar(join(raiz, pasta));
  if (links.length > 0)
    return {
      ok: false,
      erros: links.map(
        (caminho) => `${pasta}/${caminho}: link simbólico não é aceito; use o arquivo de verdade`,
      ),
    };

  const pastaReal = realpathSync(join(raiz, pasta));
  const erros: string[] = [];
  const lidos: ArquivoLido[] = [];
  for (const caminho of arquivos) {
    const arquivo = join(raiz, pasta, caminho);
    if (!estaNoLugar(caminho)) {
      lidos.push({ caminho, dados: undefined });
      continue;
    }
    // De novo logo antes de importar: um arquivo trocado por um link nesse meio-tempo não
    // leva para fora da pasta. Só uma corrida chega aqui, e por isso não há teste estável.
    if (!dentroDe(pastaReal, realpathSync(arquivo))) {
      erros.push(`${pasta}/${caminho}: link simbólico não é aceito; use o arquivo de verdade`);
      continue;
    }
    try {
      const modulo = (await import(pathToFileURL(arquivo).href)) as { default?: unknown };
      lidos.push({ caminho, dados: modulo.default });
    } catch (erro) {
      erros.push(`${pasta}/${caminho}: não deu para ler: ${motivoDe(erro)}`);
    }
  }
  return erros.length > 0 ? { ok: false, erros } : { ok: true, valor: lidos };
}

/** O conteúdo pronto para as páginas, ou todos os problemas, cada um com o arquivo e o campo. */
export async function carregarConteudo(
  raiz: string,
  variavel: string | undefined,
  ambiente: 'previa' | 'producao',
): Promise<Resultado<Conteudo>> {
  const pasta = pastaDoConteudo(raiz, variavel);
  if (!pasta.ok) return pasta;
  const lidos = await lerPasta(raiz, pasta.valor);
  if (!lidos.ok) return lidos;
  const conteudo = validarConteudo(pasta.valor, lidos.valor);
  if (!conteudo.ok || ambiente === 'previa') return conteudo;
  return semExemplos(pasta.valor, conteudo.valor);
}
