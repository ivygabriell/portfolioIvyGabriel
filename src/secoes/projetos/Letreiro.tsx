// O letreiro dos projetos (R-03): os nomes gigantes, com o detalhe embaixo e o disco ao lado. O
// build e a ilha usam este mesmo componente. Ele sai do build com todos os detalhes abertos e sem
// botões: é o que se lê sem JavaScript. No navegador, fica um aberto por vez (escolha.ts).
import { useRef, useSyncExternalStore } from 'react';
import type { CorDoBot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import type { Ilustracao as NomeDaIlustracao } from '../../conteudo/esquemas';
import { useMovimento } from '../../ilhas/movimento';
import { Disco } from './Disco';
import { andarComAsSetas, useEscolha, useMedidas } from './escolha';

/** Um projeto já no idioma da página, só com o que ela mostra. */
export interface ProjetoDoLetreiro {
  readonly id: string;
  readonly titulo: string;
  readonly estado: string;
  readonly resumo: string;
  readonly tecnologias?: readonly string[];
  readonly planejadas?: readonly string[];
  readonly repositorio?: string;
  readonly demonstracao?: string;
  /** O fim do nome dos links, só para quem ouve: "de Loja". */
  readonly doProjeto: string;
  readonly ilustracao?: NomeDaIlustracao;
  readonly cores: { readonly nome: CorDoBot; readonly disco: CorDoBot };
}

export interface PropriedadesDoLetreiro {
  readonly projetos: readonly ProjetoDoLetreiro[];
  readonly textos: {
    readonly tecnologias: string;
    readonly planejada: string;
    readonly codigo: string;
    readonly codigoEmBreve: string;
    readonly demonstracao: string;
  };
}

interface PropriedadesDoDetalhe {
  projeto: ProjetoDoLetreiro;
  textos: PropriedadesDoLetreiro['textos'];
}

function Tecnologias({ projeto, textos }: PropriedadesDoDetalhe) {
  const { tecnologias = [], planejadas = [] } = projeto;
  if (tecnologias.length + planejadas.length === 0) return null;
  return (
    <ul className="projetos-tecnologias" aria-label={textos.tecnologias}>
      {tecnologias.map((nome) => (
        <li key={nome}>{nome}</li>
      ))}
      {planejadas.map((nome) => (
        <li key={nome}>
          {nome} <span className="projetos-planejada">{textos.planejada}</span>
        </li>
      ))}
    </ul>
  );
}

function Links({ projeto, textos }: PropriedadesDoDetalhe) {
  const doProjeto = <span className="so-leitor">{projeto.doProjeto}</span>;
  return (
    <div className="projetos-links">
      {projeto.repositorio ? (
        <a className="projetos-link link-externo" href={projeto.repositorio}>
          {/* O espaço fica fora do trecho escondido, para o nome sair "Código de Loja". */}
          {textos.codigo} {doProjeto}
        </a>
      ) : (
        <p className="projetos-em-breve">{textos.codigoEmBreve}</p>
      )}
      {projeto.demonstracao && (
        <a className="projetos-link link-externo" href={projeto.demonstracao}>
          {textos.demonstracao} {doProjeto}
        </a>
      )}
    </div>
  );
}

const semAssinatura = () => () => {};

export function Letreiro({ projetos, textos }: PropriedadesDoLetreiro) {
  // No build e na hidratação vale o terceiro argumento, como no Menu.tsx: os botões só existem
  // quando funcionam.
  const montado = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const lista = useRef<HTMLDivElement>(null);
  const { aberto, escolheu, escolher } = useEscolha(lista);
  useMedidas(lista, aberto);
  const anima = useMovimento(lista);
  useOlhos(lista, anima);
  const visto = aberto === undefined ? undefined : projetos[aberto];

  return (
    <div
      ref={lista}
      className="projetos-lista"
      data-um-aberto={visto && ''}
      data-escolheu={escolheu ? '' : undefined}
      data-anima={anima ? '' : undefined}
    >
      {projetos.map((projeto, i) => {
        const estaAberto = !visto || projeto === visto;
        const detalhe = `projetos-detalhe-${projeto.id}`;
        return (
          <article
            key={projeto.id}
            className={`projetos-item bot-cor-${projeto.cores.nome}`}
            data-aberto={estaAberto ? '' : undefined}
          >
            <h3 className="projetos-nome">
              {montado ? (
                // O aberto não fecha, só dá lugar a outro: o aria-disabled diz isso (APG, Accordion).
                <button
                  type="button"
                  className="projetos-botao"
                  aria-expanded={estaAberto}
                  aria-disabled={projeto === visto || undefined}
                  aria-controls={detalhe}
                  onClick={() => escolher(i)}
                  onKeyDown={(evento) => andarComAsSetas(lista, evento, i)}
                >
                  {projeto.titulo}
                </button>
              ) : (
                projeto.titulo
              )}
            </h3>
            <div id={detalhe} className="projetos-detalhe">
              <div className="projetos-dentro">
                {!visto && i === 0 && <Disco projeto={projeto} />}
                <div className="projetos-info">
                  <p className="projetos-estado rotulo">{projeto.estado}</p>
                  <p className="projetos-resumo">{projeto.resumo}</p>
                  <Tecnologias projeto={projeto} textos={textos} />
                  <Links projeto={projeto} textos={textos} />
                </div>
              </div>
            </div>
          </article>
        );
      })}
      {visto && <Disco projeto={visto} monta />}
    </div>
  );
}
