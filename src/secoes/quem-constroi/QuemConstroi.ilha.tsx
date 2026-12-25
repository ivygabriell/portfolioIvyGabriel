// A ilha de quem constrói (R-38): a obra, com a queda e o conserto das letras.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Obra, type PropriedadesDaObra } from './Obra';

export function montar(lugar: HTMLElement): void {
  const { bots, derrubar } = lerPropriedades<PropriedadesDaObra>(lugar);
  hydrateRoot(lugar, <Obra bots={bots} derrubar={derrubar} />);
}
