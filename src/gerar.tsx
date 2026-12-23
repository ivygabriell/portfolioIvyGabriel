// Gera o HTML de cada página no build (SPEC.md, "Tech Stack"). Quem chama é o
// scripts/build.mjs, que grava os arquivos em dist/.
// https://react.dev/reference/react-dom/static/prerenderToNodeStream
import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { curriculoDo, type EnderecosDosCurriculos } from './conteudo/curriculo';
import type { Conteudo } from './conteudo/esquemas';
import { carregarConteudo } from './conteudo/ler';
import { TEXTOS } from './idiomas/textos';
import { Documento } from './paginas/Documento';
import { Inicio } from './paginas/Inicio';
import { NaoEncontrada } from './paginas/NaoEncontrada';
import { Raiz } from './paginas/Raiz';
import { secoesExistentes } from './secoes/existentes';

interface Site {
  ambiente: 'previa' | 'producao';
  siteUrl: string;
  token: string | null;
}

/** Os endereços dos arquivos do navegador, com o hash que o Vite põe no nome. */
interface Arquivos {
  ilhas: string;
  idioma: string;
  estilos: string;
  /** O PDF de cada idioma que tem um, achado pelo scripts/curriculo.mjs (R-12). */
  curriculos?: EnderecosDosCurriculos;
}

interface Pagina {
  lang: 'pt-BR' | 'en';
  titulo: string;
  foraDosBuscadores?: boolean;
  /** A raiz só salta para o idioma: a visita conta na página de destino (R-10). */
  semMedicao?: boolean;
  /** Só a página com uma ilha pede o script delas, que traz o React. */
  comIlhas?: boolean;
  corpo: ReactNode;
}

const temProjetos = (conteudo: Conteudo) => secoesExistentes(conteudo).includes('projetos');

// O scripts/build.mjs confere a CONTEUDO por aqui, para achar a pasta do currículo ao lado dela.
export { pastaDoConteudo } from './conteudo/ler';

// Cada arquivo de dist/ e a página dele (Estratégia como mapa). A 404 da raiz vale para
// qualquer endereço fora de /en/, e a de en/ para os de dentro: a hospedagem serve o 404.html
// mais próximo do endereço pedido (SPEC.md, "Página não encontrada").
const PAGINAS: Readonly<
  Record<string, (conteudo: Conteudo, curriculos: EnderecosDosCurriculos) => Pagina>
> = {
  'index.html': ({ site }) => ({
    lang: 'pt-BR',
    titulo: site.topo.nome,
    semMedicao: true,
    corpo: <Raiz topo={site.topo} />,
  }),
  'pt/index.html': (conteudo, curriculos) => ({
    lang: TEXTOS.pt.lang,
    titulo: `${conteudo.site.topo.nome} · ${conteudo.site.topo.titulo.pt}`,
    comIlhas: true,
    corpo: (
      <Inicio
        idioma="pt"
        conteudo={conteudo}
        curriculo={curriculoDo('pt', conteudo.site.topo.nome, curriculos)}
      />
    ),
  }),
  'en/index.html': (conteudo, curriculos) => ({
    lang: TEXTOS.en.lang,
    titulo: `${conteudo.site.topo.nome} · ${conteudo.site.topo.titulo.en}`,
    comIlhas: true,
    corpo: (
      <Inicio
        idioma="en"
        conteudo={conteudo}
        curriculo={curriculoDo('en', conteudo.site.topo.nome, curriculos)}
      />
    ),
  }),
  '404.html': (conteudo) => ({
    lang: TEXTOS.pt.lang,
    titulo: `${TEXTOS.pt.naoEncontrada.titulo} · ${conteudo.site.topo.nome}`,
    foraDosBuscadores: true,
    corpo: (
      <NaoEncontrada
        idioma="pt"
        nome={conteudo.site.topo.nome}
        temProjetos={temProjetos(conteudo)}
      />
    ),
  }),
  'en/404.html': (conteudo) => ({
    lang: TEXTOS.en.lang,
    titulo: `${TEXTOS.en.naoEncontrada.titulo} · ${conteudo.site.topo.nome}`,
    foraDosBuscadores: true,
    corpo: (
      <NaoEncontrada
        idioma="en"
        nome={conteudo.site.topo.nome}
        temProjetos={temProjetos(conteudo)}
      />
    ),
  }),
};

/**
 * O HTML de um documento. Um erro dentro de um <Suspense> não derruba a geração: o React só
 * avisa no onError e deixa o fallback no lugar. Aqui ele vira erro, para o build falhar.
 * https://react.dev/reference/react-dom/static/prerenderToNodeStream#parameters
 */
async function gerarHtml(documento: ReactNode, scripts: string[]): Promise<string> {
  const erros: unknown[] = [];
  const { prelude } = await prerenderToNodeStream(documento, {
    bootstrapModules: scripts,
    onError: (erro) => {
      erros.push(erro);
    },
  });
  const html = await text(prelude);
  if (erros.length > 0) throw erros[0];
  return html;
}

// Os valores da CONTEUDO que levam à pasta conteudo/, que é a única da produção real.
const CONTEUDO_DA_PRODUCAO: ReadonlySet<string | undefined> = new Set([
  undefined,
  '',
  'conteudo',
  'conteudo/',
]);

/**
 * Se o endereço é do domínio .test, reservado para testes (RFC 6761): ele não resolve na
 * internet pública, e só os builds do CI o usam. O host vem da URL já interpretada, que o põe
 * em minúsculas; um .test no meio não conta, e um seguido de ponto é recusado por cautela.
 */
function enderecoDeTeste(siteUrl: string): boolean {
  return new URL(siteUrl).hostname.endsWith('.test');
}

/**
 * A trava da produção (#116): uma CONTEUDO esquecida nas variáveis da hospedagem, como a das
 * fixtures, faria o site publicado sair com o conteúdo falso. Fora do .test, só conteudo/.
 */
function conferirPastaDaProducao(site: Site, variavel: string | undefined): void {
  if (site.ambiente !== 'producao' || enderecoDeTeste(site.siteUrl)) return;
  if (CONTEUDO_DA_PRODUCAO.has(variavel)) return;
  throw new Error(
    `CONTEUDO="${variavel}" não vale na produção de ${site.siteUrl}: ela só lê a pasta conteudo/. Apague a variável CONTEUDO do build da produção, ou deixe-a vazia.`,
  );
}

/**
 * O HTML de cada página, pelo caminho do arquivo dentro de dist/. Antes de tudo, o conteúdo:
 * com qualquer problema, o build falha com a lista inteira (R-04). Na produção real, só a pasta
 * conteudo/.
 * @param pastaDoConteudo a variável CONTEUDO; sem ela, conteudo/.
 */
export async function gerarPaginas(
  site: Site,
  arquivos: Arquivos,
  pastaDoConteudo = process.env.CONTEUDO,
): Promise<Map<string, string>> {
  conferirPastaDaProducao(site, pastaDoConteudo);
  const conteudo = await carregarConteudo(process.cwd(), pastaDoConteudo, site.ambiente);
  if (!conteudo.ok) throw new Error(`o conteúdo tem problemas:\n${conteudo.erros.join('\n')}`);

  const paginas = new Map<string, string>();
  for (const [arquivo, montar] of Object.entries(PAGINAS)) {
    const pagina = montar(conteudo.valor, arquivos.curriculos ?? {});
    const documento = (
      <Documento
        lang={pagina.lang}
        titulo={pagina.titulo}
        foraDosBuscadores={pagina.foraDosBuscadores}
        nome={conteudo.valor.site.topo.nome}
        estilos={arquivos.estilos}
        siteUrl={site.siteUrl}
        token={pagina.semMedicao ? null : site.token}
      >
        {pagina.corpo}
      </Documento>
    );
    const scripts = pagina.comIlhas ? [arquivos.ilhas, arquivos.idioma] : [arquivos.idioma];
    try {
      paginas.set(arquivo, await gerarHtml(documento, scripts));
    } catch (erro) {
      const motivo = erro instanceof Error ? erro.message : String(erro);
      throw new Error(`${arquivo}: ${motivo}`, { cause: erro });
    }
  }
  return paginas;
}
