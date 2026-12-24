// A seção de quem constrói (R-38). Fica fora da página até ter conteúdo (existentes.ts).
import { Secao, type PropriedadesDaSecao } from '../Secao';

export function QuemConstroi({ idioma }: PropriedadesDaSecao) {
  return <Secao id="quem-constroi" idioma={idioma} />;
}
