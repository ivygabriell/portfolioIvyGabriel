// A seção de experiência (R-05). Por enquanto, só o título.
import { Secao, type PropriedadesDaSecao } from '../Secao';

export function Experiencia({ idioma }: PropriedadesDaSecao) {
  return <Secao id="experiencia" idioma={idioma} />;
}
