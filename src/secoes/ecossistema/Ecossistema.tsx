// A seção do ecossistema (R-37). Fica fora da página até ter conteúdo (existentes.ts).
import { Secao, type PropriedadesDaSecao } from '../Secao';

export function Ecossistema({ idioma }: PropriedadesDaSecao) {
  return <Secao id="ecossistema" idioma={idioma} />;
}
