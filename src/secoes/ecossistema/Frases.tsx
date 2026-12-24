// As paradas do Ecossistema em lista (R-37): o nome de cada projeto e o que ele faz.
import type { Parada } from './Mapa';

export function Frases({ paradas }: { paradas: readonly Parada[] }) {
  return (
    <ol className="ecossistema-frases">
      {paradas.map(({ id, nome, frase, cores }) => (
        <li key={id} className={`ecossistema-parada ecossistema-cor-${cores.nome}`}>
          <h3 className="ecossistema-nome">{nome}</h3>
          <p className="ecossistema-frase">{frase}</p>
        </li>
      ))}
    </ol>
  );
}
