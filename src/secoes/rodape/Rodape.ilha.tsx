// A ilha do rodapé (R-06): os pulinhos e a decolagem de "Voltar ao topo". O link já vem no HTML.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { VoltarAoTopo, type PropriedadesDoVoltarAoTopo } from './VoltarAoTopo';

export function montar(lugar: HTMLElement): void {
  const { texto } = lerPropriedades<PropriedadesDoVoltarAoTopo>(lugar);
  hydrateRoot(lugar, <VoltarAoTopo texto={texto} />);
}
