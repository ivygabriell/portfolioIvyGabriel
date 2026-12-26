// A parte da viagem do Ecossistema que toca a página (R-37): lê as medidas da tela e põe o mapa e
// os bots no lugar. A conta está em camera.ts. Nada aqui muda a rolagem: ela só é lida.
import { rondaDo, seAfasta, type Camera, type Medidas, type Momento } from './camera';

interface Lugar {
  x: number;
  y: number;
}

/** Os elementos da seção que a viagem mede e move. */
export interface Palco {
  secao: HTMLElement;
  /** O que fica preso à tela, com o título, a frase da abertura e a cena. */
  moldura: HTMLElement;
  mapa: HTMLElement;
  bots: HTMLElement[];
}

export function acharPalco(cena: HTMLElement): Palco | undefined {
  const moldura = cena.closest<HTMLElement>('.ecossistema-moldura');
  const secao = moldura?.parentElement;
  const mapa = cena.querySelector<HTMLElement>('.ecossistema-mapa');
  if (!moldura || !secao || !mapa) return undefined;
  return {
    secao,
    moldura,
    mapa,
    bots: [...mapa.querySelectorAll<HTMLElement>('.ecossistema-bot')],
  };
}

const pe = (elemento: HTMLElement) => elemento.offsetTop + elemento.offsetHeight;

export function medir({ moldura, mapa }: Palco): Medidas {
  const todos = (seletor: string) => [...moldura.querySelectorAll<HTMLElement>(seletor)];
  const altura = moldura.offsetHeight;
  const discos = todos('.ecossistema-no:not(.ecossistema-no-metodo)');
  const sobe = (seletor: string) =>
    Math.max(0, ...todos(seletor).map((frase) => altura - frase.offsetTop));
  // O disco do método tem o centro no offset, pelo translate, e o nome se mede a partir dele.
  const [metodo] = todos('.ecossistema-no-metodo');
  const [nome] = todos('.ecossistema-no-metodo .ecossistema-rotulo');
  return {
    desktop: matchMedia('(width >= 1000px)').matches,
    largura: mapa.offsetWidth,
    altura,
    alturaDoMapa: mapa.offsetHeight,
    // O offset não conta o translate de -50% do CSS: ele já é o centro do disco.
    discos: discos.map(({ offsetLeft: x, offsetTop: y }) => ({ x, y })),
    raio: (discos[0]?.offsetWidth ?? 0) / 2,
    fimDoTitulo: Math.max(...todos(':scope > :is(h2, p)').map(pe)),
    frase: sobe('.ecossistema-parada:not([data-metodo])'),
    fraseDoMapa: sobe('.ecossistema-parada[data-metodo]'),
    nomeDoMetodo:
      metodo && nome
        ? metodo.offsetTop - metodo.offsetHeight / 2 + pe(nome) - mapa.offsetHeight
        : 0,
  };
}

/** Quanto da viagem já se rolou, de 0 a 1. */
export function quantoRolou({ secao, moldura }: Palco): number {
  const { top, height } = secao.getBoundingClientRect();
  return -top / Math.max(1, height - moldura.offsetHeight);
}

export function porOMapa({ mapa }: Palco, { x, y, escala }: Camera): void {
  mapa.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${escala.toFixed(4)})`;
}

/** O ponto de uma linha do mapa, em px. As linhas são desenhadas em porcentagem dele. */
function pontoDa(linha: SVGGeometryElement, parte: number, medidas: Medidas): Lugar {
  const { x, y } = linha.getPointAtLength(linha.getTotalLength() * parte);
  return { x: (x * medidas.largura) / 100, y: (y * medidas.alturaDoMapa) / 100 };
}

function porOBot(bot: HTMLElement | undefined, { x, y }: Lugar, pulo: number): void {
  if (bot) bot.style.transform = `translate(${x.toFixed(1)}px, ${(y - pulo).toFixed(1)}px)`;
}
/** Quanto o bot está fora do chão, com tantos pulinhos no caminho. */
const pulinho = (parte: number, quantos: number) => Math.abs(Math.sin(parte * Math.PI * quantos));

/** Onde está o bot que viaja com a câmera. Na última parada, ele espera atrás do disco. */
function viagemDo({ de, andou }: Momento, projetos: number) {
  return de < projetos - 1 ? { linha: de, andou } : { linha: de - 1, andou: 1 };
}

/**
 * Põe os bots no lugar e devolve de qual projeto cada um saiu, que é a cor dele. O primeiro viaja
 * com a câmera, pela rolagem; no mapa, todos fazem a ronda, e o tempo passa só para eles.
 */
export function porOsBots(
  { mapa, bots }: Palco,
  momento: Momento,
  medidas: Medidas,
  segundos: number,
): number[] {
  const tela = medidas.desktop ? 'desktop' : 'celular';
  const linhas = mapa.querySelectorAll<SVGPathElement>(`.ecossistema-linhas-${tela} path`);
  const anel = mapa.querySelector<SVGEllipseElement>(`.ecossistema-linhas-${tela} ellipse`);
  const projetos = medidas.discos.length;

  const caminhos = medidas.discos.map((_, i) => {
    const viaja = i === 0 && !seAfasta(momento, projetos);
    const { linha, andou } = viaja ? viagemDo(momento, projetos) : rondaDo(i, segundos, projetos);
    const desenhada = linhas[linha];
    return {
      saiuDe: viaja && andou > 0.5 ? linha + 1 : linha,
      lugar: desenhada && pontoDa(desenhada, andou, medidas),
      pulo: pulinho(andou, viaja ? 4 : 5) * 7,
    };
  });
  // 0,32 rad/s, e a elipse começa a ser medida na ponta direita.
  const volta = (0.75 + (segundos * 0.32) / (2 * Math.PI)) % 1;
  const noAnel = anel && pontoDa(anel, volta, medidas);

  // Primeiro se lê tudo, e só então se escreve: assim o navegador não refaz a conta a cada bot.
  caminhos.forEach(({ lugar, pulo }, i) => {
    if (lugar) porOBot(bots[i], lugar, pulo);
  });
  if (noAnel) porOBot(bots[projetos], noAnel, pulinho(segundos, 4 / Math.PI) * 4);
  return caminhos.map(({ saiuDe }) => saiuDe);
}

/** Devolve tudo ao CSS, que tem o lugar de cada coisa no mapa parado. */
export function soltar({ mapa, bots }: Palco): void {
  for (const elemento of [mapa, ...bots]) elemento.style.removeProperty('transform');
}
