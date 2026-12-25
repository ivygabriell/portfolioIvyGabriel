// A parte do contato que precisa de JavaScript: o botão de copiar o e-mail (R-06). O lugar vem
// vazio, porque sem JavaScript o botão não existe: a ilha monta do zero, sem hidratar.
import { createRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { CopiarEmail, type PropriedadesDoCopiarEmail } from './CopiarEmail';

export function montar(lugar: HTMLElement): void {
  const textos = lerPropriedades<PropriedadesDoCopiarEmail>(lugar);
  createRoot(lugar).render(
    <CopiarEmail copiar={textos.copiar} copiado={textos.copiado} naoCopiado={textos.naoCopiado} />,
  );
}
