// Gera o HTML de cada página no build (SPEC.md, "Tech Stack"). Quem chama é o
// scripts/build.mjs, que grava os arquivos em dist/.
// https://react.dev/reference/react-dom/static/prerenderToNodeStream
import { text } from 'node:stream/consumers';
import { prerenderToNodeStream } from 'react-dom/static';
import { PaginaDeProva } from './paginas/PaginaDeProva';

interface Site {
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

/** O HTML de cada página, pelo caminho do arquivo dentro de dist/. */
export async function gerarPaginas(site: Site, arquivos: Arquivos): Promise<Map<string, string>> {
  const paginas = new Map<string, string>();
  for (const { arquivo, idioma, titulo } of PAGINAS) {
    const { prelude } = await prerenderToNodeStream(
      <PaginaDeProva
        idioma={idioma}
        titulo={titulo}
        estilos={arquivos.estilos}
        siteUrl={site.siteUrl}
        token={site.token}
      />,
      { bootstrapModules: [arquivos.ilhas] },
    );
    paginas.set(arquivo, await text(prelude));
  }
  return paginas;
}
