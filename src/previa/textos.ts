// O que a prévia do link diz de quem a pessoa é (R-07), tirado do topo do conteúdo. O título, a
// descrição e a imagem saem daqui, e por isso dizem sempre o mesmo.
import type { Site } from '../conteudo/esquemas';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

type Topo = Site['topo'];

// O endereço que vai escrito na imagem, como no desenho. O domínio é uma decisão da pessoa (R-15).
const DOMINIO = 'ivygabriel.com';

/** O título da página do idioma, também na prévia: "Nome · Full Stack Developer". */
export function tituloDoSite(topo: Pick<Topo, 'nome' | 'titulo'>, idioma: Idioma): string {
  return `${topo.nome} · ${topo.titulo[idioma]}`;
}

/** A descrição para a prévia e para os buscadores: o que o topo da página já diz. */
export function descricaoDoSite(topo: Topo, idioma: Idioma): string {
  const vaga = [topo.titulo[idioma], topo.nivel[idioma], topo.modalidade[idioma]].join(' · ');
  return `${vaga}. ${topo.frase[idioma]}`;
}

/** O que está escrito na imagem, de cima para baixo: nome, título, nível com o foco e domínio. */
export function textosDaImagem(topo: Topo, idioma: Idioma): [string, string, string, string] {
  const { lang, rodape } = TEXTOS[idioma];
  const nivel = topo.nivel[idioma];
  const linha = `${nivel.charAt(0).toLocaleUpperCase(lang)}${nivel.slice(1)} · ${rodape.focoEm} ${topo.foco[idioma]}`;
  return [topo.nome, topo.titulo[idioma], linha, DOMINIO];
}

/** O mesmo, num texto só: o que fica guardado no arquivo da imagem e o que se compara com ele. */
export function textoGuardado(topo: Topo, idioma: Idioma): string {
  return textosDaImagem(topo, idioma).join('\n');
}
