// O letreiro dos projetos (R-03): os nomes gigantes, com o detalhe embaixo e o disco ao lado. O
// build e a ilha usam este mesmo componente. Ele sai do build com todos os detalhes abertos e sem
// botões: é o que se lê sem JavaScript.
import { Bot, type CorDoBot } from '../../bots/Bot';
import type { Ilustracao as NomeDaIlustracao } from '../../conteudo/esquemas';
import { Ilustracao } from './ilustracoes/Ilustracao';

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

/** O disco com a ilustração e o bot, que veste a cor do nome. É tudo enfeite. */
function Disco({ projeto }: { projeto: ProjetoDoLetreiro }) {
  const { ilustracao, cores } = projeto;
  return (
    // A classe do bot dá ao disco a cor, em --corpo.
    <div className={`projetos-disco bot-cor-${cores.disco}`} aria-hidden="true">
      {ilustracao && (
        <span className="projetos-desenho">
          <Ilustracao nome={ilustracao} />
        </span>
      )}
      <span className="projetos-bot">
        <Bot cor={cores.nome} tamanho="projetos" />
      </span>
    </div>
  );
}

export function Letreiro({ projetos, textos }: PropriedadesDoLetreiro) {
  return (
    <div className="projetos-lista">
      {projetos.map((projeto, i) => (
        <article
          key={projeto.id}
          className={`projetos-item bot-cor-${projeto.cores.nome}`}
          data-aberto=""
        >
          <h3 className="projetos-nome">{projeto.titulo}</h3>
          <div className="projetos-detalhe">
            <div className="projetos-dentro">
              {i === 0 && <Disco projeto={projeto} />}
              <div className="projetos-info">
                <p className="projetos-estado rotulo">{projeto.estado}</p>
                <p className="projetos-resumo">{projeto.resumo}</p>
                <Tecnologias projeto={projeto} textos={textos} />
                <Links projeto={projeto} textos={textos} />
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
