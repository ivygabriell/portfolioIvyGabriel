// O arquivo da seção que o carregador pede quando ela chega perto: assume o mapa e as frases que já
// estão no HTML do build.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Viagem, type PropriedadesDaViagem } from './Viagem';

export function montar(lugar: HTMLElement): void {
  const { paradas } = lerPropriedades<PropriedadesDaViagem>(lugar);
  hydrateRoot(lugar, <Viagem paradas={paradas} />);
}
