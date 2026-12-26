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

/**
 * A linha da vaga, na descrição e na imagem: "Júnior · Java e React · remoto". Sem tecnologias no
 * conteúdo, a linha fica sem elas.
 */
function linhaDaVaga(topo: Topo, idioma: Idioma): string {
  const { lang } = TEXTOS[idioma];
  const nivel = topo.nivel[idioma];
  const partes = [
    // "júnior" → "Júnior", porque começa a linha.
    nivel.charAt(0).toLocaleUpperCase(lang) + nivel.slice(1),
    new Intl.ListFormat(lang).format(topo.tecnologias ?? []),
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
