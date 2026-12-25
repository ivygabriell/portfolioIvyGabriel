// As paradas do Ecossistema em lista (R-37): o nome de cada projeto e o que ele faz. Na viagem, só
// uma aparece por vez, e a lista continua inteira para o leitor de tela.
import type { Parada } from './Mapa';

// Uma palavra maior do que esta não cabe na linha com a letra grande da viagem.
const LETRAS_POR_LINHA = 10;
const temPalavraLonga = (nome: string) =>
  nome.split(/\s+/).some((palavra) => palavra.length > LETRAS_POR_LINHA);

export function Frases({ paradas, naVez }: { paradas: readonly Parada[]; naVez?: string }) {
  return (
    <ol className="ecossistema-frases">
      {paradas.map(({ id, nome, frase, metodo, cores }) => (
        <li
          key={id}
          className={`ecossistema-parada ecossistema-cor-${cores.nome}`}
          data-longa={temPalavraLonga(nome) ? '' : undefined}
          data-metodo={metodo ? '' : undefined}
          data-na-vez={id === naVez ? '' : undefined}
        >
          <h3 className="ecossistema-nome">{nome}</h3>
          <p className="ecossistema-frase">{frase}</p>
        </li>
      ))}
    </ol>
  );
}
