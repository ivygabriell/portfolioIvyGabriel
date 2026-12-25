// O movimento do topo: monta a Cena por cima do que o build escreveu.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Cena, type PropriedadesDaCena } from './Cena';

export function montar(lugar: HTMLElement): void {
  const { nome, titulo, prompt, avatar, foto } = lerPropriedades<PropriedadesDaCena>(lugar);
  hydrateRoot(
    lugar,
    <Cena nome={nome} titulo={titulo} prompt={prompt} avatar={avatar} foto={foto} />,
  );
}
