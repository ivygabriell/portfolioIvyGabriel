// O que se mexe nas habilidades (R-11): hidrata a mesma caixa que o build escreveu no HTML.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Caixa, type PropriedadesDaCaixa } from './Caixa';

export function montar(lugar: HTMLElement): void {
  const { categorias, textos } = lerPropriedades<PropriedadesDaCaixa>(lugar);
  hydrateRoot(lugar, <Caixa categorias={categorias} textos={textos} />);
}
