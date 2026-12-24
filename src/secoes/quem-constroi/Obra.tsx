// A obra de "Quem constrói" (R-38): os quatro bots no chão, cada um com o nome e o que faz.
import { Bot } from '../../bots/Bot';
import type { NomeDoBot } from './letras';

export interface PropriedadesDaObra {
  readonly bots: readonly {
    readonly cor: NomeDoBot;
    readonly nome: string;
    readonly funcao: string;
  }[];
}

export function Obra({ bots }: PropriedadesDaObra) {
  return (
    <div className="quem-constroi-obra">
      <ul className="quem-constroi-bots">
        {bots.map(({ cor, nome, funcao }) => (
          <li key={cor}>
            <span className="quem-constroi-bot">
              <Bot cor={cor} tamanho="quem-constroi" />
            </span>
            <h3>{nome}</h3>
            <p>{funcao}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
