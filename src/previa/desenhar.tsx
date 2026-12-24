// O desenho da imagem de prévia do link (R-07), como em processo/telas/tela-previa-1200x630-*.png.
// Não é uma página do site: o scripts/imagem-de-previa.mjs abre este HTML e o fotografa. As
// medidas são as do desenho, em pixels, e o CSS é o src/estilos/imagem-de-previa.css.
import { renderToStaticMarkup } from 'react-dom/server';
import type { Site } from '../conteudo/esquemas';
import { carregarConteudo } from '../conteudo/ler';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { IDIOMAS } from '../paginas/Idiomas';
import { API } from '../pecas/API';
import { PecaTela } from '../pecas/PecaTela';
import { escalaDoNome } from '../secoes/topo/escala';
import { textoGuardado, textosDaImagem } from './textos';

// Onde cada texto precisa acabar: o nome, antes da porta de sinal; os outros, antes das peças.
const ATE_A_PORTA = 800;
const ATE_AS_PECAS = 940;

function ImagemDePrevia({ topo, idioma }: { topo: Site['topo']; idioma: Idioma }) {
  const [nome, titulo, linha, dominio] = textosDaImagem(topo, idioma);
  return (
    <html lang={TEXTOS[idioma].lang}>
      <head>
        <meta charSet="utf-8" />
        <title>{nome}</title>
        <link rel="stylesheet" href="/imagem.css" />
      </head>
      <body className="imagem-de-previa">
        <svg className="imagem-de-previa-fundo" viewBox="0 0 1200 630">
          <path
            className="imagem-de-previa-linha"
            d="M819 249H1136V630M1100 107H1136M1100 447H1136"
          />
          <circle className="imagem-de-previa-porta" cx="819" cy="249" r="12" />
          <text
            className={`imagem-de-previa-nome imagem-de-previa-nome-${escalaDoNome(topo.nome).desktop}`}
            x="64"
            y="257"
            data-ate={ATE_A_PORTA}
          >
            {nome}
          </text>
          <text
            className="imagem-de-previa-titulo"
            x="64"
            y="343"
            lang={langDoTexto(topo.titulo)}
            data-ate={ATE_AS_PECAS}
          >
            {titulo}
          </text>
          <text className="imagem-de-previa-nicho" x="64" y="398" data-ate={ATE_AS_PECAS}>
            {linha}
          </text>
          <text className="imagem-de-previa-dominio" x="64" y="563" data-ate={ATE_AS_PECAS}>
            {dominio}
          </text>
          <path className="imagem-de-previa-sublinhado" d="M64 576H250" />
        </svg>
        <div className="imagem-de-previa-peca imagem-de-previa-tela">
          <PecaTela pequenaAte={1023} />
        </div>
        <div className="imagem-de-previa-peca imagem-de-previa-api">
          <API idioma={idioma} />
        </div>
      </body>
    </html>
  );
}

/** O HTML de cada imagem e o que está escrito nela, com o conteúdo da pasta. */
export async function imagensParaDesenhar(raiz: string, pasta = 'conteudo') {
  const conteudo = await carregarConteudo(raiz, pasta, 'previa');
  if (!conteudo.ok) throw new Error(`o conteúdo tem problemas:\n${conteudo.erros.join('\n')}`);
  const { topo } = conteudo.valor.site;
  return IDIOMAS.map((idioma) => ({
    idioma,
    html: `<!DOCTYPE html>${renderToStaticMarkup(<ImagemDePrevia topo={topo} idioma={idioma} />)}`,
    textos: textoGuardado(topo, idioma),
  }));
}
