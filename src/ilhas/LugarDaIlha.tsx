// O lugar de uma seção que se mexe: o carregador.ts o acha pelo data-ilha, pede o arquivo da seção
// quando ele chega perto e o monta aqui. O que vem dentro é o estado parado, já no HTML.
import type { ReactNode } from 'react';

interface Propriedades<T> {
  /** O nome da pasta em src/secoes/, com o arquivo <Nome>.ilha.tsx. */
  secao: string;
  /** O que a ilha precisa para montar o mesmo que o build. Fica no HTML, à vista de todos. */
  propriedades: T;
  children?: ReactNode;
}

export function LugarDaIlha<T extends object>({ secao, propriedades, children }: Propriedades<T>) {
  return (
    <div data-ilha={secao} data-propriedades={JSON.stringify(propriedades)}>
      {children}
    </div>
  );
}

/** O outro lado, no navegador: as mesmas propriedades do build. */
export function lerPropriedades<T extends object>(lugar: HTMLElement): T {
  return JSON.parse(lugar.dataset.propriedades ?? '') as T;
}
