// O letreiro no navegador (R-03): o React assume o HTML que o build gerou, já completo e aberto.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Letreiro, type PropriedadesDoLetreiro } from './Letreiro';

export function montar(lugar: HTMLElement): void {
  const { projetos, textos } = lerPropriedades<PropriedadesDoLetreiro>(lugar);
  hydrateRoot(lugar, <Letreiro projetos={projetos} textos={textos} />);
}
