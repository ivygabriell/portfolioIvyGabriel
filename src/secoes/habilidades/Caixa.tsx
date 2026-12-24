// A caixa das habilidades: as categorias com os itens, em texto (R-11).
import type { CorDaCategoria } from './cores';

export interface CategoriaNaCaixa {
  readonly id: string;
  readonly nome: string;
  readonly cor: CorDaCategoria;
  readonly itens: readonly { readonly id: string; readonly nome: string }[];
}

export interface PropriedadesDaCaixa {
  readonly categorias: readonly CategoriaNaCaixa[];
}

export function Caixa({ categorias }: PropriedadesDaCaixa) {
  return (
    <div className="habilidades">
      {categorias.map(({ id, nome, cor, itens }) => (
        <section
          key={id}
          className={`habilidades-categoria habilidades-cor-${cor}${cor === 'ia' ? ' habilidades-inteira' : ''}`}
        >
          <h3 className="habilidades-nome">{nome}</h3>
          <ul className="habilidades-itens">
            {itens.map((item) => (
              <li key={item.id} className="habilidades-item">
                {item.nome}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
