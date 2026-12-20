// A porta única para o conteúdo (padrão Fachada): escolhe a pasta, lê os arquivos, valida e,
// na produção, barra o exemplo. É a borda com o sistema de arquivos; a regra fica em
// validar.ts. Toda função devolve um Resultado, e nenhuma lança erro.
import { lstatSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Conteudo } from './esquemas';
import { semExemplos, validarConteudo, type ArquivoLido, type Resultado } from './validar';

const PADRAO = 'conteudo';

// Segmentos de letras, números, hífen e sublinhado, separados por uma barra. Sem ponto, não
// há "..", nem pasta escondida; sem "/" ou "\" no começo, não há caminho absoluto.
const PASTA = /^[A-Za-z0-9_-]+(\/[A-Za-z0-9_-]+)*$/;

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
  const dentro = relative(realpathSync(raiz), realpathSync(caminho));
  if (dentro.startsWith('..') || dentro.startsWith(sep))
    return { ok: false, erros: [`CONTEUDO: a pasta "${pasta}" leva para fora do repositório.`] };
  return { ok: true, valor: pasta };
}

/**
 * O export default de cada arquivo da pasta, com o caminho dentro dela. O Node tira os tipos
 * do .ts ao importar. Um arquivo que não é .ts vai sem dados, e a validação acusa o lugar.
 * https://nodejs.org/api/typescript.html#type-stripping
 */
export async function lerPasta(raiz: string, pasta: string): Promise<Resultado<ArquivoLido[]>> {
  const caminhos = readdirSync(join(raiz, pasta), { recursive: true, encoding: 'utf8' })
    .filter((caminho) => !caminho.split(sep).some((parte) => parte.startsWith('.')))
    .filter((caminho) => !lstatSync(join(raiz, pasta, caminho)).isDirectory())
    .map((caminho) => caminho.split(sep).join('/'))
    .sort();

  const erros: string[] = [];
  const lidos: ArquivoLido[] = [];
  for (const caminho of caminhos) {
    const arquivo = join(raiz, pasta, caminho);
    if (lstatSync(arquivo).isSymbolicLink()) {
      erros.push(`${pasta}/${caminho}: link simbólico não é aceito; use o arquivo de verdade`);
      continue;
    }
    if (!caminho.endsWith('.ts')) {
      lidos.push({ caminho, dados: undefined });
      continue;
    }
    try {
      const modulo = (await import(pathToFileURL(arquivo).href)) as { default?: unknown };
      lidos.push({ caminho, dados: modulo.default });
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro);
      erros.push(`${pasta}/${caminho}: não deu para ler: ${motivo}`);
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
