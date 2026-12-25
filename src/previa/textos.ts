// O que a prévia do link diz de quem a pessoa é (R-07), tirado do topo do conteúdo. O título, a
// descrição e a imagem saem daqui, e por isso dizem sempre o mesmo.
import type { Site } from '../conteudo/esquemas';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';

type Topo = Site['topo'];

/** O título da página do idioma, também na prévia: "Nome · Full Stack Developer". */
export function tituloDoSite(topo: Pick<Topo, 'nome' | 'titulo'>, idioma: Idioma): string {
  return `${topo.nome} · ${topo.titulo[idioma]}`;
}

/** "júnior" → "Júnior", para começar uma frase. */
const comMaiuscula = (texto: string, idioma: Idioma) =>
  `${texto.charAt(0).toLocaleUpperCase(TEXTOS[idioma].lang)}${texto.slice(1)}`;

/** A linha da vaga: "Júnior · Java e React · remoto". Sem tecnologias no conteúdo, fica sem elas. */
function linhaDaVaga(topo: Topo, idioma: Idioma): string {
  const partes = [
    comMaiuscula(topo.nivel[idioma], idioma),
    new Intl.ListFormat(TEXTOS[idioma].lang).format(topo.tecnologias ?? []),
    topo.modalidade[idioma],
  ];
  return partes.filter(Boolean).join(' · ');
}

/**
 * A descrição para a prévia e para os buscadores: o que o topo da página já diz. A frase continua o
 * título, como no topo.
 */
export function descricaoDoSite(topo: Topo, idioma: Idioma): string {
  return `${topo.titulo[idioma]} ${topo.frase[idioma]} ${linhaDaVaga(topo, idioma)}.`;
}

/** O que está escrito na imagem, de cima para baixo: o nome, o título e a linha da vaga. */
export function textosDaImagem(topo: Topo, idioma: Idioma): [string, string, string] {
  return [topo.nome, topo.titulo[idioma], linhaDaVaga(topo, idioma)];
}

/** O mesmo, num texto só: o que fica guardado no arquivo da imagem e o que se compara com ele. */
export function textoGuardado(topo: Topo, idioma: Idioma): string {
  return textosDaImagem(topo, idioma).join('\n');
}
