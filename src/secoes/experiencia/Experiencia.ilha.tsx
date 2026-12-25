// As portas no navegador: a mesma árvore do HTML do build, que passa a responder.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Portas, type PropriedadesDasPortas } from './Portas';

export function montar(lugar: HTMLElement): void {
  const { portas } = lerPropriedades<PropriedadesDasPortas>(lugar);
  hydrateRoot(lugar, <Portas portas={portas} />);
}
