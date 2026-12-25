// O crachá no navegador: a mesma árvore do HTML do build, que passa a se mexer.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Cracha, type PropriedadesDoCracha } from './Cracha';

export function montar(lugar: HTMLElement): void {
  const { nome, titulo, langDoTitulo, qualidades } = lerPropriedades<PropriedadesDoCracha>(lugar);
  hydrateRoot(
    lugar,
    <Cracha nome={nome} titulo={titulo} langDoTitulo={langDoTitulo} qualidades={qualidades} />,
  );
}
