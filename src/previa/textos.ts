// O que a prévia do link diz de quem a pessoa é (R-07), tirado do topo do conteúdo. O título, a
// descrição e a imagem saem daqui, e por isso dizem sempre o mesmo.
import type { Site } from '../conteudo/esquemas';
import type { Idioma } from '../idiomas/tipos';

type Topo = Site['topo'];

/** O título da página do idioma, também na prévia: "Nome · Full Stack Developer". */
export function tituloDoSite(topo: Pick<Topo, 'nome' | 'titulo'>, idioma: Idioma): string {
  return `${topo.nome} · ${topo.titulo[idioma]}`;
}

/** A descrição para a prévia e para os buscadores: o que o topo da página já diz. */
export function descricaoDoSite(topo: Topo, idioma: Idioma): string {
  const vaga = [topo.titulo[idioma], topo.nivel[idioma], topo.modalidade[idioma]].join(' · ');
  return `${vaga}. ${topo.frase[idioma]}`;
}
