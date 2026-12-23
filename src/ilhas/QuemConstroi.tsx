// A faixa "Quem constrói" (R-38 e design-system.md, 1A): os quatro bots na linha de montagem. O HTML
// gerado é a faixa parada, com as falas em texto na legenda, e vale também sem JavaScript.
import { Bot, type NomeDoBot } from '../paginas/Bot';
import { CenarioDaFaixa } from './CenarioDaFaixa';

export interface BotDaFaixa {
  readonly bot: NomeDoBot;
  readonly nome: string;
  readonly nomeDoBotao: string;
  /** Sem fala, o bot fica na fila, mas não é botão. */
  readonly fala?: string | undefined;
}

export interface PropriedadesDeQuemConstroi {
  readonly titulo: string;
  readonly dica: string;
  readonly fechar: string;
  readonly bots: readonly BotDaFaixa[];
}

const TITULO = 'quem-constroi';

export function QuemConstroi({ titulo, dica, bots }: PropriedadesDeQuemConstroi) {
  const falas = bots.flatMap(({ bot, nome, fala }) => (fala ? [{ bot, nome, fala }] : []));
  const maisLonga = falas.reduce((a, { fala }) => (fala.length > a.length ? fala : a), '');
  return (
    <figure className="quem-constroi" aria-labelledby={TITULO}>
      <h3 id={TITULO} className="quem-constroi-titulo rotulo">
        {titulo}
      </h3>
      <div className="quem-constroi-fila">
        <CenarioDaFaixa />
        {bots.map(({ bot }) => (
          <span key={bot} className={`quem-constroi-lugar quem-constroi-${bot}`} aria-hidden="true">
            <Bot nome={bot} className="quem-constroi-bot" />
          </span>
        ))}
      </div>
      {/* O lugar do balão, já com a altura da fala mais longa: a faixa não cresce quando a ilha
          monta nem quando um bot fala. O texto dela é do CSS, e não se repete na página. */}
      <div
        className="quem-constroi-reserva"
        aria-hidden="true"
        data-fala={maisLonga}
        data-dica={dica}
      />
      {/* A dica só aparece com a ilha montada, no lugar das falas (QuemConstroi.css). */}
      <p className="quem-constroi-dica">{dica}</p>
      <figcaption className="quem-constroi-falas">
        {falas.map(({ bot, nome, fala }) => (
          <p key={bot}>
            <strong className="rotulo">{`${nome}:`}</strong> {fala}
          </p>
        ))}
      </figcaption>
    </figure>
  );
}
