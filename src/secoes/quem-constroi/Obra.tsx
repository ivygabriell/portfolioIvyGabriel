// A obra de "Quem constrói" (R-38), que é a ilha da seção: os quatro bots no chão, cada um com o
// nome e o que faz, e o botão que derruba as letras do título. Parada, é o que sai do build.
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Bot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { criarCena, type Cena } from './cena';
import type { NomeDoBot } from './letras';

export interface PropriedadesDaObra {
  readonly bots: readonly {
    readonly cor: NomeDoBot;
    readonly nome: string;
    readonly funcao: string;
  }[];
  /** O texto do botão. */
  readonly derrubar: string;
}

const semAssinatura = () => () => {};
// Um tempo para a pessoa ver o título inteiro antes de ele cair.
const ESPERA_DA_ENTRADA = 450;

export function Obra({ bots, derrubar }: PropriedadesDaObra) {
  // O botão só existe no navegador (ver Menu.tsx). Com movimento reduzido, o CSS o esconde.
  const montada = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const obra = useRef<HTMLDivElement>(null);
  const secao = useRef<Element>(null);
  const cena = useRef<Cena>(null);
  const peca = useRef<Element>(null);
  // Quantas vezes o botão foi apertado. Nada na tela o mostra: é o sinal que o teste sem rastro
  // procura, porque a queda da entrada mexe nas letras antes de qualquer clique.
  const [vezes, setVezes] = useState(0);
  // A queda começa quando a obra chega à tela, e o movimento vale enquanto o título aparece.
  const chegou = useMovimento(obra);
  const anima = useMovimento(secao);
  useOlhos(obra, anima, peca);

  useEffect(() => {
    if (!chegou || !obra.current || cena.current) return;
    cena.current = criarCena(obra.current);
    cena.current.derrubar(ESPERA_DA_ENTRADA);
  }, [chegou]);

  useEffect(() => {
    if (!anima) return;
    // Conta a partir de agora: o tempo fora da tela não passa para a cena.
    let antes = performance.now();
    let quadro = requestAnimationFrame(function mover() {
      const agora = performance.now();
      cena.current?.passar(agora - antes);
      antes = agora;
      peca.current = cena.current?.letraNaObra() ?? null;
      quadro = requestAnimationFrame(mover);
    });
    return () => cancelAnimationFrame(quadro);
  }, [anima]);

  return (
    <div
      // Os dois ficam prontos antes dos efeitos do useMovimento, que os vigiam.
      ref={(elemento) => {
        obra.current = elemento;
        secao.current = elemento?.closest('section') ?? null;
      }}
      className="quem-constroi-obra"
      data-vezes={vezes}
    >
      <ul className="quem-constroi-bots">
        {bots.map(({ cor, nome, funcao }) => (
          <li key={cor}>
            {/* Clicar no bot o faz pular. É brincadeira de mouse e toque: nada depende disso. */}
            <span
              role="presentation"
              className="quem-constroi-bot"
              data-bot-da-obra={cor}
              onClick={() => cena.current?.pular(cor)}
            >
              <Bot cor={cor} tamanho="quem-constroi" />
            </span>
            <h3>{nome}</h3>
            <p>{funcao}</p>
          </li>
        ))}
      </ul>
      <div className="quem-constroi-acao">
        {montada && (
          <button
            type="button"
            className="botao quem-constroi-derrubar"
            onClick={() => {
              cena.current?.derrubar();
              setVezes(vezes + 1);
            }}
          >
            {derrubar}
          </button>
        )}
      </div>
    </div>
  );
}
