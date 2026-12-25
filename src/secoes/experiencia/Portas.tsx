// As portas da experiência (R-05). No build, todas abertas: lado a lado no desktop e uma sobre a outra
// no celular. No navegador, o desktop abre uma por vez, e o bot acompanha a porta que se olha.
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from 'react';
import type { CorDoBot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { BotDasPortas } from './BotDasPortas';

/** Um texto do conteúdo, com o idioma dele quando não é o da página (WCAG 3.1.2). */
interface Texto {
  readonly texto: string;
  readonly lang?: 'en';
}

export interface Porta {
  readonly id: string;
  readonly nome: Texto;
  readonly papel?: Texto;
  readonly vinculo?: string;
  readonly periodo?: string;
  readonly itens: readonly string[];
}

export interface PropriedadesDasPortas {
  readonly portas: readonly Porta[];
}

/** A porta e o bot em cima dela têm a mesma cor. Da quarta porta em diante, elas se repetem. */
const CORES = ['topo', 'builder', 'revisao'] as const satisfies readonly CorDoBot[];
const corDa = (indice: number) => CORES[indice % CORES.length] ?? CORES[0];

/** Até três portas cabem lado a lado; com mais, ficam uma sobre a outra também no desktop. */
const LADO_A_LADO = 3;

/** O nome com mais letras do que isso não cabe na porta: fica com metade do tamanho. */
const LETRAS_DO_NOME = 9;

/** O papel, o vínculo e o período, numa linha. O que falta some; sem nenhum, some a linha. */
function Cargo({ porta }: { porta: Porta }) {
  const { papel, vinculo, periodo } = porta;
  if (!papel && !periodo) return null;
  return (
    <p className="experiencia-cargo">
      {papel && (
        <span className="experiencia-papel">
          <b lang={papel.lang}>{papel.texto}</b>
          {vinculo && ` · ${vinculo}`}
        </span>
      )}
      {papel && periodo && ' '}
      {periodo && <span className="experiencia-periodo">{periodo}</span>}
    </p>
  );
}

/** A resposta de uma consulta de mídia. No build e na hidratação não há tela: undefined. */
function useConsulta(consulta: string): boolean | undefined {
  return useSyncExternalStore(
    (avisar) => {
      const midia = matchMedia(consulta);
      midia.addEventListener('change', avisar);
      return () => midia.removeEventListener('change', avisar);
    },
    () => matchMedia(consulta).matches,
    () => undefined,
  );
}

/** A porta em que o bot está. Ela foi escolhida, ou veio com a chegada na seção e com a leitura. */
interface Vez {
  readonly qual: number;
  readonly escolhida: boolean;
}

export function Portas({ portas }: PropriedadesDasPortas) {
  const cena = useRef<HTMLDivElement>(null);
  // Onde o mouse estava no último aviso. Fora da seção, undefined.
  const mouse = useRef<string>(undefined);
  // Sem a vez, todas abertas: no HTML do build e até a seção aparecer ou alguém escolher.
  const [vez, setVez] = useState<Vez>();
  const larga = useConsulta('(width >= 1000px)');
  const menosMovimento = useConsulta('(prefers-reduced-motion: reduce)');
  const anima = useMovimento(cena);
  useOlhos(cena, anima);

  const cabem = portas.length <= LADO_A_LADO;
  const ladoALado = larga === true && cabem;
  const comBotao = ladoALado && portas.length > 1;
  const umaPorVez = comBotao && (vez !== undefined || !menosMovimento);
  const qual = vez?.qual ?? 0;

  // Ao aparecer, a primeira porta abre. O React refaz a árvore na hora, antes de mostrar esta:
  // https://react.dev/reference/react/useState#storing-information-from-previous-renders
  if (anima && !vez) setVez({ qual: 0, escolhida: false });

  // Uma sobre a outra, a vez é da porta que passa pelo meio da tela.
  useEffect(() => {
    if (!anima || ladoALado || !cena.current) return;
    const artigos = [...cena.current.querySelectorAll('article')];
    const leitura = new IntersectionObserver(
      (entradas) => {
        const lida = entradas.find((entrada) => entrada.isIntersecting);
        if (!lida) return;
        const nova = artigos.indexOf(lida.target as HTMLElement);
        setVez((atual) => (atual?.qual === nova ? atual : { qual: nova, escolhida: false }));
      },
      { rootMargin: '-50% 0px' },
    );
    for (const artigo of artigos) leitura.observe(artigo);
    return () => leitura.disconnect();
  }, [anima, ladoALado]);

  const escolher = (nova: number) => setVez({ qual: nova, escolhida: true });

  // A porta que anda por baixo do mouse parado também avisa, ao trocar de tamanho ou com a rolagem:
  // só conta o mouse que mudou de lugar. O primeiro aviso, ao entrar na seção, ainda não diz se ele
  // andou.
  function aoPassar({ pointerType, clientX, clientY }: PointerEvent, porta: number) {
    const andou = mouse.current !== undefined && mouse.current !== `${clientX} ${clientY}`;
    if (pointerType === 'mouse' && andou && umaPorVez && anima && porta !== qual) escolher(porta);
  }

  const arranjo = [
    'experiencia-portas',
    cabem && `experiencia-lado-a-lado experiencia-lado-a-lado-${portas.length}`,
    umaPorVez && 'experiencia-uma-por-vez',
  ];
  return (
    <div
      ref={cena}
      className={arranjo.filter(Boolean).join(' ')}
      data-vez={vez?.qual}
      onPointerMove={({ clientX, clientY }) => (mouse.current = `${clientX} ${clientY}`)}
      onPointerLeave={() => (mouse.current = undefined)}
    >
      {portas.map((porta, indice) => (
        <article
          key={porta.id}
          className={`experiencia-porta experiencia-porta-${corDa(indice)}`}
          data-porta={vez?.qual === indice ? (vez.escolhida ? 'escolhida' : 'da-vez') : undefined}
          onPointerMove={(evento) => aoPassar(evento, indice)}
          onPointerUp={comBotao ? undefined : () => escolher(indice)}
        >
          <div className="experiencia-dentro">
            <h3
              className={
                porta.nome.texto.length > LETRAS_DO_NOME
                  ? 'experiencia-nome experiencia-nome-comprido'
                  : 'experiencia-nome'
              }
              lang={porta.nome.lang}
            >
              {comBotao ? (
                <button
                  type="button"
                  className="experiencia-botao"
                  aria-expanded={vez === undefined || vez.qual === indice}
                  aria-controls={`experiencia-${porta.id}`}
                  onClick={() => escolher(indice)}
                >
                  {porta.nome.texto}
                </button>
              ) : (
                porta.nome.texto
              )}
            </h3>
            <Cargo porta={porta} />
            <ul id={`experiencia-${porta.id}`} className="experiencia-itens">
              {porta.itens.map((item) => (
                <li key={item} className="experiencia-item">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </article>
      ))}
      <BotDasPortas
        cor={corDa(qual)}
        qual={qual}
        ladoALado={ladoALado}
        anima={anima}
        aoTocar={() => escolher((qual + 1) % portas.length)}
      />
    </div>
  );
}
