// O crachá (R-19): o bot, o nome, o título e as qualidades, pendurados numa fita. No build e com
// movimento reduzido, ele fica reto, com a primeira qualidade acesa. No navegador, balança ao entrar
// na tela, acende uma qualidade por vez e pode ser puxado. Puxar é só enfeite: não faz nada, e por
// isso não tem foco nem papel de controle.
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Bot, type CorDoBot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { balancar, EMPURRAO, EMPURRAO_NA_TELA_ESTREITA, limitar, PARADO } from './pendulo';

export interface PropriedadesDoCracha {
  readonly nome: string;
  readonly titulo: string;
  /** O idioma do título, quando não é o da página (WCAG 3.1.2). */
  readonly langDoTitulo?: 'en';
  readonly qualidades: readonly string[];
}

/** A cor de cada qualidade, que o bot veste quando ela acende. Da sexta em diante, se repetem. */
const CORES = [
  'topo',
  'builder',
  'designer',
  'revisao',
  'ferramentas',
] as const satisfies readonly CorDoBot[];
const corDa = (indice: number) => CORES[indice % CORES.length] ?? CORES[0];

/** O tempo de cada qualidade acesa, em ms (token --duracao-cracha-qualidade). */
const VEZ = 2300;
/** Quantos graus o crachá anda para cada px da mão, e até onde. */
const GRAUS_POR_PX = 0.09;
const PUXADA_MAXIMA = 20;
/** Com a inclinação e a velocidade somadas abaixo disto, o crachá está quieto. */
const QUIETO = 0.12;
/** O toque leve, em graus por segundo: chega a pouco mais de 1 grau. */
const TOQUE = 5;
/** Depois de uma aba lenta, o balanço continua de onde estava, em vez de dar um salto. */
const QUADRO_MAXIMO = 1 / 30;

/** A mão que segura o crachá: de onde ela veio e o ângulo a que o leva. */
interface Mao {
  readonly ponteiro: number;
  readonly x: number;
  readonly desde: number;
  angulo: number;
}

/** O bot se achata, pula e volta. */
const PULINHO = [
  { transform: 'none' },
  { transform: 'scale(1.12, 0.84)' },
  { transform: 'translateY(-9%) scale(0.97, 1.04)' },
  { transform: 'none' },
];

export function Cracha({ nome, titulo, langDoTitulo, qualidades }: PropriedadesDoCracha) {
  const gancho = useRef<HTMLDivElement>(null);
  const pendurado = useRef<HTMLDivElement>(null);
  const bot = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const balanco = useRef(PARADO);
  const mao = useRef<Mao>(undefined);
  const [acesa, setAcesa] = useState(0);
  const anima = useMovimento(gancho);
  useOlhos(gancho, anima, lista);
  const destacada = anima ? acesa : 0;

  // O balanço, um quadro por vez. O ângulo vai para o CSS sem passar pelo React.
  useEffect(() => {
    const cracha = pendurado.current;
    if (!anima || !cracha) return;
    const larga = matchMedia('(width >= 1000px)').matches;
    const velocidade = larga ? EMPURRAO : EMPURRAO_NA_TELA_ESTREITA;
    balanco.current = { ...PARADO, inclinacao: { valor: 0, velocidade } };
    let antes = performance.now();
    let quadro = requestAnimationFrame(function mover() {
      const agora = performance.now();
      const segundos = Math.min((agora - antes) / 1000, QUADRO_MAXIMO);
      antes = agora;
      balanco.current = balancar(balanco.current, segundos, mao.current?.angulo);
      cracha.style.setProperty('--angulo', `${balanco.current.inclinacao.valor.toFixed(2)}deg`);
      cracha.style.setProperty('--giro', `${balanco.current.giro.valor.toFixed(2)}deg`);
      quadro = requestAnimationFrame(mover);
    });
    return () => {
      cancelAnimationFrame(quadro);
      mao.current = undefined;
      cracha.style.removeProperty('--angulo');
      cracha.style.removeProperty('--giro');
    };
  }, [anima]);

  // A qualidade seguinte acende. A que acende com o mouse recomeça a contagem.
  useEffect(() => {
    if (!anima || qualidades.length < 2) return;
    const vez = setTimeout(() => setAcesa((acesa + 1) % qualidades.length), VEZ);
    return () => clearTimeout(vez);
  }, [anima, acesa, qualidades.length]);

  // A cada qualidade, o bot pula, e o crachá que já estava quieto leva um toque leve.
  useEffect(() => {
    if (!anima) return;
    bot.current?.animate(PULINHO, { duration: 420, easing: 'ease-out' });
    const { valor, velocidade } = balanco.current.inclinacao;
    if (mao.current || Math.abs(valor) + Math.abs(velocidade) > QUIETO) return;
    const toque = acesa % 2 === 0 ? TOQUE : -TOQUE;
    balanco.current = { ...balanco.current, inclinacao: { valor, velocidade: toque } };
  }, [anima, acesa]);

  function segurar(evento: PointerEvent<HTMLDivElement>) {
    if (!anima || evento.button !== 0 || mao.current) return;
    // Daqui em diante, o crachá ouve este ponteiro mesmo fora dele.
    evento.currentTarget.setPointerCapture(evento.pointerId);
    const desde = balanco.current.inclinacao.valor;
    mao.current = { ponteiro: evento.pointerId, x: evento.clientX, desde, angulo: desde };
  }

  function levar({ pointerId, clientX }: PointerEvent) {
    if (mao.current?.ponteiro !== pointerId) return;
    const { x, desde } = mao.current;
    mao.current.angulo = limitar(desde - (clientX - x) * GRAUS_POR_PX, PUXADA_MAXIMA);
  }

  function soltar({ pointerId }: PointerEvent) {
    if (mao.current?.ponteiro === pointerId) mao.current = undefined;
  }

  return (
    <div ref={gancho} className="sobre-gancho">
      <div
        ref={pendurado}
        className="sobre-pendurado"
        data-puxavel={anima ? '' : undefined}
        onPointerDown={segurar}
        onPointerMove={levar}
        onLostPointerCapture={soltar}
      >
        <div className="sobre-sombra-do-cracha" />
        <div className="sobre-cracha">
          <div className="sobre-rosto">
            <div ref={bot} className="sobre-bot">
              <Bot cor={corDa(destacada)} tamanho="cracha" />
            </div>
          </div>
          <p className="sobre-nome">{nome}</p>
          <p className="sobre-titulo" lang={langDoTitulo}>
            {titulo}
          </p>
          {qualidades.length > 0 && (
            <ul ref={lista} className="sobre-qualidades">
              {qualidades.map((qualidade, indice) => (
                <li
                  key={qualidade}
                  className={`sobre-qualidade bot-cor-${corDa(indice)}`}
                  data-acesa={indice === destacada ? '' : undefined}
                  onPointerEnter={() => anima && setAcesa(indice)}
                >
                  {qualidade}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
