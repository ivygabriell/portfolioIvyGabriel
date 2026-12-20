// Gera o HTML de cada página no build (SPEC.md, "Tech Stack"). Quem chama é o
// scripts/build.mjs, que grava os arquivos em dist/.
// https://react.dev/reference/react-dom/static/prerenderToNodeStream
import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { carregarConteudo } from './conteudo/ler';
import { PaginaDeProva } from './paginas/PaginaDeProva';

interface Site {
  ambiente: 'previa' | 'producao';
  siteUrl: string;
  token: string | null;
}

/** Os endereços dos arquivos do navegador, com o hash que o Vite põe no nome. */
interface Arquivos {
  ilhas: string;
  estilos: string;
}

const PAGINAS = [
  { arquivo: 'index.html', idioma: 'pt-BR', titulo: 'Página de prova' },
  { arquivo: 'pt/index.html', idioma: 'pt-BR', titulo: 'Página de prova' },
  { arquivo: 'en/index.html', idioma: 'en', titulo: 'Test page' },
  { arquivo: '404.html', idioma: 'pt-BR', titulo: 'Prova da página não encontrada' },
  { arquivo: 'en/404.html', idioma: 'en', titulo: 'Not found test page' },
] as const;

/**
 * O HTML de um documento. Um erro dentro de um <Suspense> não derruba a geração: o React só
 * avisa no onError e deixa o fallback no lugar. Aqui ele vira erro, para o build falhar.
 * https://react.dev/reference/react-dom/static/prerenderToNodeStream#parameters
 */
async function gerarHtml(documento: ReactNode, script: string): Promise<string> {
  const erros: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(documento, {
    bootstrapModules: [script],
    onError: (erro) => {
      erros.push(erro);
    },
  });
  const html = await text(prelude);
  if (erros.length > 0) throw erros[0];
  return html;
}

/**
 * O HTML de cada página, pelo caminho do arquivo dentro de dist/. Antes de tudo, o conteúdo:
 * com qualquer problema, o build falha com a lista inteira (R-04). As páginas passam a usar o
 * conteúdo a partir da T08.
 * @param pastaDoConteudo a variável CONTEUDO; sem ela, conteudo/.
 */
export async function gerarPaginas(
  site: Site,
  arquivos: Arquivos,
  pastaDoConteudo = process.env.CONTEUDO,
): Promise<Map<string, string>> {
  const conteudo = await carregarConteudo(process.cwd(), pastaDoConteudo, site.ambiente);
  if (!conteudo.ok) throw new Error(`o conteúdo tem problemas:\n${conteudo.erros.join('\n')}`);

  const paginas = new Map<string, string>();
  for (const { arquivo, idioma, titulo } of PAGINAS) {
    const pagina = (
      <PaginaDeProva
        idioma={idioma}
        titulo={titulo}
        estilos={arquivos.estilos}
        siteUrl={site.siteUrl}
        token={site.token}
      />
    );
    try {
      paginas.set(arquivo, await gerarHtml(pagina, arquivos.ilhas));
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro);
      throw new Error(`${arquivo}: ${motivo}`, { cause: erro });
    }
  }
  return paginas;
}
