// O mapa do Ecossistema (R-37): os projetos ligados num laço, e o do método no anel em volta. É
// desenho: quem usa leitor de tela ouve a lista de frases, com os mesmos nomes.
import { Bot } from '../../bots/Bot';
import type { Ilustracao as NomeDaIlustracao } from '../../conteudo/esquemas';
import type { CoresDoProjeto } from '../projetos/ilustracoes/cores';
import { Ilustracao } from '../projetos/ilustracoes/Ilustracao';
import { lugaresPara, TELAS, TRACOS, type Lugar } from './tracos';

/** Uma parada, só com o que a tela mostra, já no idioma da página. */
export interface Parada {
  id: string;
  nome: string;
  frase: string;
  /** O projeto do método, que fica no anel, fora do caminho. */
  metodo: boolean;
  cores: CoresDoProjeto;
  ilustracao?: NomeDaIlustracao;
}

function Projeto({ parada, lugar }: { parada: Parada; lugar: Lugar | 'metodo' }) {
  return (
    <div className={`ecossistema-no ecossistema-no-${lugar}`}>
      <div className={`ecossistema-disco ecossistema-cor-${parada.cores.disco}`}>
        {parada.ilustracao && <Ilustracao nome={parada.ilustracao} />}
      </div>
      <b className="ecossistema-rotulo">{parada.nome}</b>
    </div>
  );
}

export function Mapa({ paradas }: { paradas: readonly Parada[] }) {
  const caminho = paradas.filter(({ metodo }) => !metodo);
  const metodo = paradas.find((parada) => parada.metodo);
  const lugares = lugaresPara(caminho.length) ?? [];
  const noCaminho = lugares.flatMap((lugar, i) => {
    const parada = caminho[i];
    return parada ? [{ lugar, parada }] : [];
  });

  return (
    <div className="ecossistema-mapa" aria-hidden="true">
      {/* Os dois desenhos saem no HTML, e o CSS mostra o da largura da tela. */}
      {TELAS.map((tela) => (
        <svg
          key={tela}
          className={`ecossistema-linhas ecossistema-linhas-${tela}`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {TRACOS[tela].linhas[lugares.length]?.map((d) => (
            <path key={d} className="ecossistema-linha" d={d} />
          ))}
          {metodo && (
            <ellipse
              className="ecossistema-anel"
              cx={TRACOS[tela].anel.cx}
              cy={TRACOS[tela].anel.cy}
              rx={TRACOS[tela].anel.rx}
              ry={TRACOS[tela].anel.ry}
            />
          )}
        </svg>
      ))}
      {noCaminho.map(({ lugar, parada }) => (
        <Projeto key={parada.id} parada={parada} lugar={lugar} />
      ))}
      {metodo && <Projeto parada={metodo} lugar="metodo" />}
      {noCaminho.map(({ lugar, parada }) => (
        <div key={parada.id} className={`ecossistema-bot ecossistema-bot-${lugar}`}>
          <Bot cor={parada.cores.nome} tamanho="ecossistema" />
        </div>
      ))}
      {metodo && (
        <div className="ecossistema-bot ecossistema-bot-anel">
          <Bot cor="revisao" tamanho="ecossistema" />
        </div>
      )}
    </div>
  );
}
