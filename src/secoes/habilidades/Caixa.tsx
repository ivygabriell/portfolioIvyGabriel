// A caixa das habilidades (R-11). No build é só a lista, montada e legível. No navegador ganha o
// botão que bagunça e monta de novo, e as categorias para pôr uma em destaque.
import { useRef, useState, useSyncExternalStore } from 'react';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import type { CorDaCategoria } from './cores';
import { Faixa } from './Faixa';
import { useQueda } from './queda';

export interface CategoriaNaCaixa {
  readonly id: string;
  readonly nome: string;
  readonly cor: CorDaCategoria;
  readonly itens: readonly { readonly id: string; readonly nome: string }[];
}

export interface PropriedadesDaCaixa {
  readonly categorias: readonly CategoriaNaCaixa[];
  readonly textos: {
    readonly categorias: string;
    readonly baguncar: string;
    readonly montar: string;
  };
}

function assinarALargura(avisar: () => void): () => void {
  addEventListener('resize', avisar);
  return () => removeEventListener('resize', avisar);
}

export function Caixa({ categorias, textos }: PropriedadesDaCaixa) {
  const cena = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const destaque = useRef<HTMLDivElement>(null);
  const [baguncada, setBaguncada] = useState(false);
  const [escolhida, setEscolhida] = useState<number>();
  // No build e na hidratação a largura é 0, e os botões ainda não existem: o HTML é o mesmo.
  const largura = useSyncExternalStore(
    assinarALargura,
    () => innerWidth,
    () => 0,
  );
  const anima = useMovimento(cena);
  useOlhos(cena, anima, lista);
  useQueda(lista, destaque, { baguncada, escolhida, anima, largura });

  function montar() {
    setBaguncada(false);
    setEscolhida(undefined);
  }
  function escolher(posicao: number) {
    if (posicao === escolhida) return montar();
    setBaguncada(true);
    setEscolhida(posicao);
  }
  const emDestaque = escolhida === undefined ? undefined : categorias[escolhida];

  return (
    <div ref={cena}>
      <div className="habilidades-acao">
        {largura > 0 && (
          <button
            type="button"
            className={`botao habilidades-monta${baguncada ? '' : ' botao-principal'}`}
            onClick={baguncada ? montar : () => setBaguncada(true)}
          >
            {baguncada ? textos.montar : textos.baguncar}
          </button>
        )}
      </div>
      <div className="habilidades-lugar-da-faixa">
        {largura > 0 && (
          <Faixa
            rotulo={textos.categorias}
            categorias={categorias}
            escolhida={escolhida}
            aoEscolher={escolher}
            montada={!baguncada}
            anima={anima}
            largura={largura}
          />
        )}
      </div>
      {/* O leitor de tela já tem o nome no botão ligado e no título da lista. */}
      {emDestaque && (
        <div
          key={emDestaque.id}
          ref={destaque}
          className={`habilidades-destaque habilidades-cor-${emDestaque.cor}`}
          aria-hidden="true"
        >
          {emDestaque.nome}
        </div>
      )}
      <div ref={lista} className="habilidades" data-baguncada={baguncada || undefined}>
        {categorias.map(({ id, nome, cor, itens }, posicao) => (
          <section
            key={id}
            className={`habilidades-categoria habilidades-cor-${cor}${cor === 'ia' ? ' habilidades-inteira' : ''}`}
            data-em-destaque={posicao === escolhida || undefined}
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
    </div>
  );
}
