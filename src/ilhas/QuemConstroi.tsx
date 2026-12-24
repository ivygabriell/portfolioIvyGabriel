// A faixa "Quem constrói" (R-38 e design-system.md, 1A): os quatro bots na linha de montagem. O HTML
// gerado é a faixa parada, com as falas em texto na legenda, e vale também sem JavaScript. Com a
// ilha montada, cada bot com fala é um botão (padrão Disclosure do APG), e a linha anda.
// https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
import { useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { Bot, type NomeDoBot } from '../paginas/Bot';
import { CenarioDaFaixa } from './CenarioDaFaixa';
import { useOlhos } from './olhos';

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
const BALAO = 'quem-constroi-balao';
const MENOS_MOVIMENTO = '(prefers-reduced-motion: reduce)';

const semAssinatura = () => () => {};
function assinarOMovimento(avisar: () => void): () => void {
  const preferencia = matchMedia(MENOS_MOVIMENTO);
  preferencia.addEventListener('change', avisar);
  return () => preferencia.removeEventListener('change', avisar);
}

/** A faixa está à vista: na tela (limiar.presenca) e com a aba aberta. Fora disso, o laço para. */
function useAVista(faixa: RefObject<HTMLElement | null>): boolean {
  const [aVista, setAVista] = useState(false);
  useEffect(() => {
    if (!faixa.current) return;
    let naTela = false;
    const conferir = () => setAVista(naTela && !document.hidden);
    const observador = new IntersectionObserver((entradas) => {
      naTela = entradas.at(-1)?.isIntersecting ?? false;
      conferir();
    });
    observador.observe(faixa.current);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      observador.disconnect();
      document.removeEventListener('visibilitychange', conferir);
    };
  }, [faixa]);
  return aVista;
}

export function QuemConstroi({ titulo, dica, fechar, bots }: PropriedadesDeQuemConstroi) {
  // No build e na hidratação vale o terceiro argumento, como em Menu.tsx.
  const montada = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const menosMovimento = useSyncExternalStore(
    assinarOMovimento,
    () => matchMedia(MENOS_MOVIMENTO).matches,
    () => true,
  );
  const [falando, setFalando] = useState<NomeDoBot>();
  const faixa = useRef<HTMLElement>(null);
  const balao = useRef<HTMLDivElement>(null);
  const aVista = useAVista(faixa);
  useOlhos(faixa, aVista && !menosMovimento, falando);

  // Só com um balão aberto. Esc fecha, e o foco fica onde está. O toque em qualquer lugar que não
  // seja um bot também fecha, até no próprio balão, onde está escrito "fechar". É o pointerup, e não
  // o click, que o Safari do iPhone não avisa fora de um controle; rolar a página com o dedo não conta.
  useEffect(() => {
    if (!falando) return;
    // O bot pode estar no pé da tela ou logo abaixo do cabeçalho, com o balão fora da vista.
    balao.current?.scrollIntoView({ block: 'nearest' });
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') setFalando(undefined);
    };
    const aoSoltar = ({ target, button }: PointerEvent) => {
      // Só o toque e o botão principal do mouse.
      if (button !== 0) return;
      const noBot = target instanceof Element && target.closest('button.quem-constroi-lugar');
      if (!noBot) setFalando(undefined);
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('pointerup', aoSoltar);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('pointerup', aoSoltar);
    };
  }, [falando]);

  const comFala = bots.flatMap(({ bot, nome, fala }) => (fala ? [{ bot, nome, fala }] : []));
  const maisLonga = comFala.reduce((a, { fala }) => (fala.length > a.length ? fala : a), '');
  const orador = comFala.find(({ bot }) => bot === falando);
  const laco = aVista ? 'rodando' : 'parado';

  // O data-laco só existe com a ilha montada: é por ele que o QuemConstroi.css troca as falas pela
  // dica e põe a linha para andar.
  return (
    <figure
      ref={faixa}
      className="quem-constroi"
      aria-labelledby={TITULO}
      data-laco={montada ? laco : undefined}
      data-falando={falando}
    >
      <h3 id={TITULO} className="quem-constroi-titulo rotulo">
        {titulo}
      </h3>
      <div className="quem-constroi-fila">
        <CenarioDaFaixa />
        {bots.map(({ bot, nomeDoBotao, fala }) => {
          const classe = `quem-constroi-lugar quem-constroi-${bot}`;
          const desenho = (
            <span className="quem-constroi-pulo" aria-hidden="true">
              <Bot nome={bot} className="quem-constroi-bot" />
            </span>
          );
          return montada && fala ? (
            <button
              key={bot}
              type="button"
              className={classe}
              aria-label={nomeDoBotao}
              aria-expanded={bot === falando}
              aria-controls={BALAO}
              onClick={() => setFalando(bot === falando ? undefined : bot)}
            >
              {desenho}
            </button>
          ) : (
            <span key={bot} className={classe}>
              {desenho}
            </span>
          );
        })}
      </div>
      {/* O lugar do balão, já com a altura da fala mais longa: a faixa não cresce quando a ilha
          monta nem quando um bot fala. O texto dela é do CSS, e não se repete na página. */}
      <div
        className="quem-constroi-reserva"
        aria-hidden="true"
        data-fala={maisLonga}
        data-dica={dica}
      />
      {/* A região existe antes da fala: o leitor de tela só anuncia o que muda dentro dela. */}
      {montada && (
        <div id={BALAO} role="status" className="quem-constroi-lugar-do-balao">
          {orador && (
            <div
              key={orador.bot}
              ref={balao}
              className={`quem-constroi-balao quem-constroi-${orador.bot}`}
            >
              {/* Sem <p>, aqui e na dica: a folha de quem aumenta o espaço entre parágrafos (WCAG
                  1.4.12) faria os dois passarem da reserva. */}
              <div className="quem-constroi-cabeca">
                <strong className="quem-constroi-etiqueta">{orador.nome}</strong>{' '}
                <span className="quem-constroi-fechar" aria-hidden="true">
                  <span>{fechar}</span> <span>Esc</span>
                </span>
              </div>
              <div>{orador.fala}</div>
              <svg className="quem-constroi-ponta" viewBox="0 0 24 16" aria-hidden="true">
                <path d="M0 0 12 15 24 0" />
              </svg>
              {/* O Builder carrega a peça na cabeça: de 768 px para cima, o balão dele abre ao lado
                  da peça, com a ponta comprida até o canto do bot. */}
              {orador.bot === 'builder' && (
                <svg className="quem-constroi-ponta-longa" viewBox="0 0 46 72" aria-hidden="true">
                  <path d="M24 0 1 71 40 0" />
                </svg>
              )}
            </div>
          )}
        </div>
      )}
      {/* A dica só aparece com a ilha montada, no lugar das falas (QuemConstroi.css). */}
      <div className="quem-constroi-dica">{dica}</div>
      <figcaption className="quem-constroi-falas">
        {comFala.map(({ bot, nome, fala }) => (
          <p key={bot}>
            <strong className="rotulo">{`${nome}:`}</strong> {fala}
          </p>
        ))}
      </figcaption>
    </figure>
  );
}
