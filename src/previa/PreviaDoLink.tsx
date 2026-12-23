// O que o <head> diz a quem mostra o link e aos buscadores (R-07): a descrição, o endereço da
// página, as versões nos dois idiomas e o cartão com a imagem.
// https://ogp.me/ e https://docs.x.com/x-for-websites/cards/overview/markup
import { OUTRO } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { ALTERNATIVAS } from './buscadores';
import { ALTURA, LARGURA, type ImagemDaPrevia } from './imagem';

/** O Open Graph pede o idioma com o país. */
const LOCALE: Readonly<Record<Idioma, string>> = { pt: 'pt_BR', en: 'en_US' };

interface Propriedades {
  idioma: Idioma;
  titulo: string;
  descricao: string;
  siteUrl: string;
  /** O endereço da página, a partir da "/". */
  caminho: string;
  /** Sem ela, a prévia sai só com o texto, e nunca com uma imagem quebrada. */
  imagem?: ImagemDaPrevia;
}

export function PreviaDoLink({
  idioma,
  titulo,
  descricao,
  siteUrl,
  caminho,
  imagem,
}: Propriedades) {
  const endereco = `${siteUrl}${caminho}`;
  const enderecoDaImagem = imagem && `${siteUrl}${imagem.endereco}`;
  return (
    <>
      <meta name="description" content={descricao} />
      <link rel="canonical" href={endereco} />
      {ALTERNATIVAS.map((versao) => (
        <link
          key={versao.hrefLang}
          rel="alternate"
          hrefLang={versao.hrefLang}
          href={`${siteUrl}${versao.caminho}`}
        />
      ))}
      <meta property="og:type" content="website" />
      <meta property="og:title" content={titulo} />
      <meta property="og:description" content={descricao} />
      <meta property="og:url" content={endereco} />
      <meta property="og:locale" content={LOCALE[idioma]} />
      <meta property="og:locale:alternate" content={LOCALE[OUTRO[idioma]]} />
      <meta name="twitter:card" content={imagem ? 'summary_large_image' : 'summary'} />
      {enderecoDaImagem && (
        <>
          <meta property="og:image" content={enderecoDaImagem} />
          <meta property="og:image:width" content={String(LARGURA)} />
          <meta property="og:image:height" content={String(ALTURA)} />
          <meta property="og:image:alt" content={titulo} />
          <meta name="twitter:image" content={enderecoDaImagem} />
        </>
      )}
    </>
  );
}
