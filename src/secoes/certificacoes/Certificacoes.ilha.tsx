// O movimento das certificações (R-19), que só chega quando a seção está perto: monta sobre as fitas
// que o build já pôs na página.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Fitas, type PropriedadesDasFitas } from './Fitas';

export function montar(lugar: HTMLElement): void {
  const { emissores } = lerPropriedades<PropriedadesDasFitas>(lugar);
  hydrateRoot(lugar, <Fitas emissores={emissores} />);
}
