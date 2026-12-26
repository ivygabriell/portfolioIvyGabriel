// Gera o HTML de cada página no build (SPEC.md, "Tech Stack"). Quem chama é o
// scripts/build.mjs, que grava os arquivos em dist/.
// https://react.dev/reference/react-dom/static/prerenderToNodeStream
import { text } from 'node:stream/consumers';
import type { ReactNode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { curriculoDo, type EnderecosDosCurriculos } from './conteudo/curriculo';
import type { Conteudo } from './conteudo/esquemas';
import { carregarConteudo } from './conteudo/ler';
import { INICIO, TEXTOS } from './idiomas/textos';
import type { Idioma } from './idiomas/tipos';
import { DadosEstruturados } from './paginas/DadosEstruturados';
import { Documento } from './paginas/Documento';
import { IDIOMAS } from './paginas/Idiomas';
import { Inicio } from './paginas/Inicio';
import { LetrasDoTexto } from './paginas/LetrasDoTexto';
import { NaoEncontrada } from './paginas/NaoEncontrada';
import { Raiz } from './paginas/Raiz';
import { pessoa, RAIZ, site as dadosDoSite } from './previa/buscadores';
import type { ImagensDaPrevia } from './previa/imagem';
import { PreviaDoLink } from './previa/PreviaDoLink';
import { descricaoDoSite, textoGuardado, tituloDoSite } from './previa/textos';
import { secoesExistentes } from './secoes/existentes';
import { lerRetrato } from './secoes/topo/retrato';

// O scripts/build.mjs confere a CONTEUDO por aqui, para achar a pasta do currículo ao lado dela.
export { pastaDoConteudo } from './conteudo/ler';
// O build grava o mapa e o robots.txt com estes textos (R-07).
export { mapaDoSite, robotsDoSite } from './previa/buscadores';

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
  /** A imagem de prévia de cada idioma que tem uma (R-07). */
  imagens?: ImagensDaPrevia;
}

/** O que cada página recebe para se montar. */
interface Partes {
  conteudo: Conteudo;
  siteUrl: string;
  curriculos: EnderecosDosCurriculos;
  imagens: ImagensDaPrevia;
  retrato?: string;
}

interface Pagina {
  lang: 'pt-BR' | 'en';
  titulo: string;
  foraDosBuscadores?: boolean;
  /** A raiz só salta para o idioma: a visita conta na página de destino (R-10). */
  semMedicao?: boolean;
  /** Só a página com uma ilha pede o script delas, que traz o React. */
  comIlhas?: boolean;
  /** O que a página diz a quem mostra o link e aos buscadores (R-07). As 404 não têm. */
  cabeca?: ReactNode;
  corpo: ReactNode;
}

/** A prévia do link de uma página, no idioma dado. */
function previaDoLink(idioma: Idioma, caminho: string, { conteudo, siteUrl, imagens }: Partes) {
  const { topo } = conteudo.site;
  return (
    <PreviaDoLink
      idioma={idioma}
      nome={topo.nome}
      titulo={tituloDoSite(topo, idioma)}
      descricao={descricaoDoSite(topo, idioma)}
      siteUrl={siteUrl}
      caminho={caminho}
      imagem={imagens[idioma]}
    />
  );
}

/** O início de um idioma. */
function inicio(idioma: Idioma, partes: Partes): Pagina {
  const { conteudo, siteUrl, curriculos, retrato } = partes;
  const { topo, contato } = conteudo.site;
  return {
    lang: TEXTOS[idioma].lang,
    titulo: tituloDoSite(topo, idioma),
    comIlhas: true,
    cabeca: (
      <>
        <LetrasDoTexto />
        {previaDoLink(idioma, INICIO[idioma], partes)}
        <DadosEstruturados dados={pessoa(idioma, topo, contato, siteUrl)} />
      </>
    ),
    corpo: (
      <Inicio
        idioma={idioma}
        conteudo={conteudo}
        curriculo={curriculoDo(idioma, topo.nome, curriculos)}
        retrato={retrato}
      />
    ),
  };
}

const temProjetos = (conteudo: Conteudo) => secoesExistentes(conteudo).includes('projetos');

// Cada arquivo de dist/ e a página dele (Estratégia como mapa). A 404 da raiz vale para
// qualquer endereço fora de /en/, e a de en/ para os de dentro: a hospedagem serve o 404.html
// mais próximo do endereço pedido (SPEC.md, "Página não encontrada").
const PAGINAS: Readonly<Record<string, (partes: Partes) => Pagina>> = {
  // Quem cola só o domínio manda esta página: ela leva a prévia em português, o de reserva.
  'index.html': (partes) => ({
    lang: 'pt-BR',
    titulo: partes.conteudo.site.topo.nome,
    semMedicao: true,
    cabeca: (
      <>
        {previaDoLink('pt', RAIZ, partes)}
        <DadosEstruturados dados={dadosDoSite(partes.conteudo.site.topo.nome, partes.siteUrl)} />
      </>
    ),
    corpo: <Raiz topo={partes.conteudo.site.topo} />,
  }),
  'pt/index.html': (partes) => inicio('pt', partes),
  'en/index.html': (partes) => inicio('en', partes),
  '404.html': ({ conteudo }) => ({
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
  'en/404.html': ({ conteudo }) => ({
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
const CONTEUDO_DO_REPOSITORIO: ReadonlySet<string | undefined> = new Set([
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
  if (CONTEUDO_DO_REPOSITORIO.has(variavel)) return;
  throw new Error(
    `CONTEUDO="${variavel}" não vale na produção de ${site.siteUrl}: ela só lê a pasta conteudo/. Apague a variável CONTEUDO do build da produção, ou deixe-a vazia.`,
  );
}

/**
 * A trava da imagem de prévia (R-07): na produção real, a imagem precisa dizer o mesmo que o
 * conteúdo. A do conteúdo de exemplo, que a produção já recusa, também não sai. Nos builds do CI,
 * com as fixtures e no domínio .test, a imagem é a de conteudo/, e não a delas.
 */
function conferirImagens(site: Site, topo: Conteudo['site']['topo'], imagens: ImagensDaPrevia) {
  if (site.ambiente !== 'producao' || enderecoDeTeste(site.siteUrl)) return;
  for (const idioma of IDIOMAS) {
    const imagem = imagens[idioma];
    if (imagem && imagem.textos !== textoGuardado(topo, idioma))
      throw new Error(
        `public${imagem.endereco} não é do conteúdo publicado. Rode npm run imagem-de-previa e envie as imagens novas.`,
      );
  }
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

  // Conferido sempre, porque o Vite o copia; mostrado só com o conteúdo do repositório. Com o das
  // fixtures, a foto de verdade não entra nos testes nem nas capturas.
  const retrato = lerRetrato(process.cwd());
  const partes: Partes = {
    conteudo: conteudo.valor,
    siteUrl: site.siteUrl,
    curriculos: arquivos.curriculos ?? {},
    imagens: arquivos.imagens ?? {},
    retrato: CONTEUDO_DO_REPOSITORIO.has(pastaDoConteudo) ? retrato : undefined,
  };
  conferirImagens(site, conteudo.valor.site.topo, partes.imagens);
  const paginas = new Map<string, string>();
  for (const [arquivo, montar] of Object.entries(PAGINAS)) {
    const pagina = montar(partes);
    const documento = (
      <Documento
        lang={pagina.lang}
        titulo={pagina.titulo}
        foraDosBuscadores={pagina.foraDosBuscadores}
        cabeca={pagina.cabeca}
        estilos={arquivos.estilos}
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
