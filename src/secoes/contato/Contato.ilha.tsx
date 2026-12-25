// A ilha do contato (R-06): hidrata as opções e os olhos, que já vieram no HTML do build.
import { hydrateRoot } from 'react-dom/client';
import { lerPropriedades } from '../../ilhas/LugarDaIlha';
import { Rosto, type PropriedadesDoRosto } from './Rosto';

export function montar(lugar: HTMLElement): void {
  const rosto = lerPropriedades<PropriedadesDoRosto>(lugar);
  hydrateRoot(
    lugar,
    <Rosto
      copiar={rosto.copiar}
      copiado={rosto.copiado}
      naoCopiado={rosto.naoCopiado}
      textoDoCurriculo={rosto.textoDoCurriculo}
      curriculo={rosto.curriculo}
      perfis={rosto.perfis}
    />,
  );
}
