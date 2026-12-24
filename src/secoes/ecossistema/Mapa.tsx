// O mapa do Ecossistema (R-37): os projetos ligados num laço, e o do método no anel em volta. É
// desenho: quem usa leitor de tela ouve a lista de frases, com os mesmos nomes.
import { memo } from 'react';
import { Bot } from '../../bots/Bot';
import type { Ilustracao as NomeDaIlustracao } from '../../conteudo/esquemas';
import type { CoresDoProjeto } from '../projetos/ilustracoes/cores';
import { Ilustracao } from '../projetos/ilustracoes/Ilustracao';
import type { Quadro } from './camera';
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

interface PropriedadesDoProjeto {
  parada: Parada;
  lugar: Lugar | 'metodo';
  /** Fora da cena, na viagem. */
  fora?: boolean;
  /** A câmera acaba de chegar: o disco dá um salto, e a ilustração se monta. */
  chegou?: boolean;
}

// O memo poupa as ilustrações, que têm muitas formas, quando só outra parte do mapa muda.
const Projeto = memo(function Projeto({ parada, lugar, fora, chegou }: PropriedadesDoProjeto) {
  return (
    <div
      className={`ecossistema-no ecossistema-no-${lugar}`}
      data-fora={fora ? '' : undefined}
      data-chegou={chegou ? '' : undefined}
    >
      <div className={`ecossistema-disco ecossistema-cor-${parada.cores.disco}`}>
        {/* A montagem é a mesma do disco dos projetos (Projetos.css). */}
        {parada.ilustracao && (
          <div className={chegou ? 'projetos-monta' : undefined}>
            <Ilustracao nome={parada.ilustracao} />
          </div>
        )}
      </div>
      <b className="ecossistema-rotulo">{parada.nome}</b>
    </div>
  );
});

interface PropriedadesDoMapa {
  paradas: readonly Parada[];
  /** O que aparece neste momento da viagem. Sem ele, o mapa parado, com tudo. */
  quadro?: Quadro;
  /** O projeto a que a câmera chegou, com a seção à vista. */
  chegouA?: number;
  /** Na viagem, de qual projeto cada bot saiu: é a cor dele. */
  saiuDe?: readonly number[];
}

export function Mapa({ paradas, quadro, chegouA, saiuDe }: PropriedadesDoMapa) {
  const caminho = paradas.filter(({ metodo }) => !metodo);
  const metodo = paradas.find((parada) => parada.metodo);
  const lugares = lugaresPara(caminho.length) ?? [];
  const noCaminho = lugares.flatMap((lugar, i) => {
    const parada = caminho[i];
    return parada ? [{ lugar, parada }] : [];
  });

  const foraDoMapa = quadro && !quadro.mapa;

  return (
    <div
      className="ecossistema-mapa"
      data-de-perto={foraDoMapa ? '' : undefined}
      aria-hidden="true"
    >
      {/* Os dois desenhos saem no HTML, e o CSS mostra o da largura da tela. */}
      {TELAS.map((tela) => (
        <svg
          key={tela}
          className={`ecossistema-linhas ecossistema-linhas-${tela}`}
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          {TRACOS[tela].linhas[lugares.length]?.map((d, i) => (
            <path
              key={d}
              className="ecossistema-linha"
              data-fora={quadro?.linhas[i] === false ? '' : undefined}
              d={d}
            />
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
      {noCaminho.map(({ lugar, parada }, i) => (
        <Projeto
          key={parada.id}
          parada={parada}
          lugar={lugar}
          fora={quadro?.discos[i] === false}
          chegou={chegouA === i}
        />
      ))}
      {metodo && <Projeto parada={metodo} lugar="metodo" fora={foraDoMapa} />}
      {noCaminho.map(({ lugar, parada }, i) => (
        <div
          key={parada.id}
          className={`ecossistema-bot ecossistema-bot-${lugar}`}
          data-fora={quadro?.bots[i] === false ? '' : undefined}
        >
          <Bot cor={(caminho[saiuDe?.[i] ?? i] ?? parada).cores.nome} tamanho="ecossistema" />
        </div>
      ))}
      {metodo && (
        <div
          className="ecossistema-bot ecossistema-bot-anel"
          data-fora={foraDoMapa ? '' : undefined}
        >
          <Bot cor="revisao" tamanho="ecossistema" />
        </div>
      )}
    </div>
  );
}
