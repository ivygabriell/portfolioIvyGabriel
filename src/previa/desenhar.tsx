// O desenho da imagem de prévia do link (R-07), como em processo/telas/13-previa-*-1200x630.png.
// Não é uma página do site: o scripts/desenho-da-previa.mjs abre este HTML no Chromium, e o comando
// o fotografa. As medidas são as do desenho, em pixels, e o CSS é o src/estilos/imagem-de-previa.css.
import { renderToStaticMarkup } from 'react-dom/server';
import { Bot, type CorDoBot } from '../bots/Bot';
import type { Olhar } from '../bots/olhos';
import type { Site } from '../conteudo/esquemas';
import { carregarConteudo } from '../conteudo/ler';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { IDIOMAS } from '../paginas/Idiomas';
import { partesDoNome } from '../paginas/Marca';
import { textoGuardado, textosDaImagem } from './textos';

const BOTS: readonly CorDoBot[] = ['designer', 'builder', 'revisao'];
/** O nome fica à esquerda dos bots, um pouco abaixo. */
const PARA_O_NOME: Olhar = { giro: -0.3, inclinacao: -0.1 };

/**
 * Cada texto diz, em data-de e data-ate, entre que pontos da largura precisa caber. As duas linhas
 * do nome, que têm data-encolhe, diminuem até caber; os outros param o comando.
 */
function ImagemDePrevia({ topo, idioma }: { topo: Site['topo']; idioma: Idioma }) {
  const [nome, titulo, linha] = textosDaImagem(topo, idioma);
  const [primeiro, resto] = partesDoNome(nome);
  return (
    <html lang={TEXTOS[idioma].lang}>
      <head>
        <meta charSet="utf-8" />
        <title>{nome}</title>
        <link rel="stylesheet" href="/imagem.css" />
      </head>
      <body className="imagem-de-previa">
        <svg className="imagem-de-previa-textos" viewBox="0 0 1200 630">
          <text
            className="imagem-de-previa-nome imagem-de-previa-primeiro"
            x="48"
            y="290"
            data-de="48"
            data-ate="608"
            data-encolhe=""
          >
            {primeiro}
          </text>
          {resto && (
            <text
              className="imagem-de-previa-nome imagem-de-previa-resto"
              x="50"
              y="522"
              data-de="50"
              data-ate="1140"
              data-encolhe=""
            >
              {resto}
            </text>
          )}
          <text
            className="imagem-de-previa-titulo"
            x="60"
            y="580"
            lang={langDoTexto(topo.titulo)}
            data-de="60"
            data-ate="520"
          >
            {titulo}
          </text>
          <text className="imagem-de-previa-vaga" x="1140" y="579" data-de="544" data-ate="1140">
            {linha}
          </text>
        </svg>
        <div className="imagem-de-previa-bots">
          {BOTS.map((cor) => (
            <Bot key={cor} cor={cor} olhar={PARA_O_NOME} />
          ))}
        </div>
      </body>
    </html>
  );
}

export function htmlDaImagem(topo: Site['topo'], idioma: Idioma): string {
  return `<!DOCTYPE html>${renderToStaticMarkup(<ImagemDePrevia topo={topo} idioma={idioma} />)}`;
}

/** O HTML de cada imagem e o que está escrito nela, com o conteúdo da pasta. */
export async function imagensParaDesenhar(raiz: string, pasta = 'conteudo') {
  const conteudo = await carregarConteudo(raiz, pasta, 'previa');
  if (!conteudo.ok) throw new Error(`o conteúdo tem problemas:\n${conteudo.erros.join('\n')}`);
  const { topo } = conteudo.valor.site;
  return IDIOMAS.map((idioma) => ({
    idioma,
    html: htmlDaImagem(topo, idioma),
    textos: textoGuardado(topo, idioma),
  }));
}
