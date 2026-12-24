// A cena de "Quem constrói" (R-38): põe na página as contas do conserto.ts. As letras ficam no h2,
// fora da ilha, e os bots, dentro dela: por isso a cena mexe só no transform de cada um, e o React
// não sabe de nada. Cada bot faz uma coisa por vez: conserta a letra dele ou pula.
import { botEm, fimDoConserto, FIM_DO_PULO, letraEm, puloEm, type Medidas } from './conserto';
import { BOTS, type NomeDoBot } from './letras';

interface Acao {
  /** No relógio da cena. */
  readonly comeco: number;
  readonly fim: number;
  /** Quem se mexe; no fim, cada um volta ao lugar. */
  readonly quem: readonly HTMLElement[];
  /** A letra que o bot conserta. O pulo não tem nenhuma. */
  readonly letra?: HTMLElement;
  readonly desenhar: (tempo: number) => void;
}

export interface Cena {
  /** Derruba as letras dos bots que estão livres. */
  derrubar: (espera?: number) => void;
  pular: (cor: NomeDoBot) => void;
  /** Faz o tempo andar e desenha. Sem isso, a cena fica parada onde está. */
  passar: (ms: number) => void;
  /** A letra que está sendo consertada, a primeira da fila: é para onde os bots olham. */
  letraNaObra: () => Element | null;
}

const ENTRE_UMA_E_OUTRA = 100;
// A altura da maiúscula na Figtree, em relação ao tamanho da letra.
const ALTURA_DA_MAIUSCULA = 0.72;

/** Do centro da letra à beirada direita da tinta, que não é a da caixa. Só o canvas sabe. */
function meiaLargura(letra: HTMLElement, largura: number): number {
  const { fontWeight, fontSize, fontFamily } = getComputedStyle(letra);
  const lapis = document.createElement('canvas').getContext('2d');
  if (!lapis) return largura / 2;
  lapis.font = `${fontWeight} ${fontSize} ${fontFamily}`;
  const medida = lapis.measureText(letra.dataset.letra ?? '');
  return medida.actualBoundingBoxRight - medida.width / 2;
}

function medir(letra: HTMLElement, bot: HTMLElement, obra: HTMLElement): Medidas {
  const daLetra = letra.getBoundingClientRect();
  const doBot = bot.getBoundingClientRect();
  const centro = daLetra.x + daLetra.width / 2;
  // Cada bot tem um quarto do chão. A vaga é o que sobra ao lado dele.
  const vaga = doBot.right + (obra.clientWidth / BOTS.length - doBot.width) / 2;
  return {
    vaga: vaga - centro,
    chao: doBot.bottom - (daLetra.y + daLetra.height / 2),
    posto: doBot.x + doBot.width / 2 - centro,
    raio: doBot.width / 2,
    altura: parseFloat(getComputedStyle(letra).fontSize) * ALTURA_DA_MAIUSCULA,
    lado: meiaLargura(letra, daLetra.width),
  };
}

interface Posicao {
  x: number;
  y: number;
  giro?: number;
  amasso?: number;
}

const posicionar = (quem: HTMLElement, { x, y, giro = 0, amasso = 0 }: Posicao) => {
  quem.style.transform = `translate(${x}px, ${y}px) rotate(${giro}deg) scale(${1 + 0.8 * amasso}, ${1 - amasso})`;
};

export function criarCena(obra: HTMLElement): Cena {
  const secao = obra.closest('section') ?? obra;
  const acoes = new Map<NomeDoBot, Acao>();
  let relogio = 0;
  const botDe = (cor: NomeDoBot) =>
    obra.querySelector<HTMLElement>(`[data-bot-da-obra="${cor}"]`) ?? undefined;

  return {
    derrubar(espera = 0) {
      for (const [vez, cor] of BOTS.entries()) {
        const letra = secao.querySelector<HTMLElement>(`[data-conserta="${cor}"]`);
        const bot = botDe(cor);
        if (!letra || !bot || acoes.has(cor)) continue;
        // Os dois estão no lugar: é a hora de medir.
        const medidas = medir(letra, bot, obra);
        const comeco = relogio + espera + vez * ENTRE_UMA_E_OUTRA;
        acoes.set(cor, {
          comeco,
          fim: comeco + fimDoConserto(vez),
          quem: [letra, bot],
          letra,
          desenhar: (tempo) => {
            posicionar(letra, letraEm(tempo, vez, medidas));
            posicionar(bot, botEm(tempo, vez, medidas));
          },
        });
      }
    },

    pular(cor) {
      const bot = botDe(cor);
      if (!bot || acoes.has(cor)) return;
      const raio = bot.clientWidth / 2;
      acoes.set(cor, {
        comeco: relogio,
        fim: relogio + FIM_DO_PULO,
        quem: [bot],
        desenhar: (tempo) => posicionar(bot, puloEm(tempo, raio)),
      });
    },

    passar(ms) {
      relogio += ms;
      for (const [cor, { comeco, fim, quem, desenhar }] of acoes) {
        if (relogio < fim) {
          if (relogio >= comeco) desenhar(relogio - comeco);
          continue;
        }
        for (const elemento of quem) elemento.style.transform = '';
        acoes.delete(cor);
      }
    },

    letraNaObra: () => BOTS.map((cor) => acoes.get(cor)?.letra).find(Boolean) ?? null,
  };
}
