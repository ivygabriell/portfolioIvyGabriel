// A queda das peças (R-11), sem biblioteca. Cada peça é uma cápsula: duas pontas a uma distância
// fixa, com uma folga redonda em volta, que é o raio. A conta é a integração de Verlet: a velocidade
// de um ponto é o quanto ele andou desde o passo anterior, e quem empurra um ponto muda a velocidade
// dele sem mais nenhuma conta. https://en.wikipedia.org/wiki/Verlet_integration
interface Ponta {
  x: number;
  y: number;
  xAntes: number;
  yAntes: number;
}

export interface Peca {
  readonly a: Ponta;
  readonly b: Ponta;
  readonly comprimento: number;
  readonly raio: number;
}

export interface Lugar {
  readonly x: number;
  readonly y: number;
  readonly angulo: number;
}

export interface Medidas {
  readonly largura: number;
  readonly altura: number;
}

/** Quem arrasta uma peça, e até onde. */
export interface Puxao {
  readonly peca: Peca;
  readonly x: number;
  readonly y: number;
}

export const PASSOS_POR_SEGUNDO = 120;
// Em px por segundo ao quadrado, já dividida pelo quadrado do passo.
const GRAVIDADE = 2300 / PASSOS_POR_SEGUNDO ** 2;
// Quanto da velocidade passa para o próximo passo: no ar, e de lado, para quem encosta em algo.
const AR = 0.99;
const ATRITO = 0.75;
// Cada volta corrige um pouco dos encontros: com mais voltas, a pilha fica mais firme.
const VOLTAS = 6;
const FORCA_DO_PUXAO = 0.2;

const ponta = (x: number, y: number): Ponta => ({ x, y, xAntes: x, yAntes: y });

export function criarPeca({
  x,
  y,
  angulo,
  largura,
  altura,
}: Lugar & { readonly largura: number; readonly altura: number }): Peca {
  const comprimento = Math.max(1, largura - altura);
  const ateAPonta = {
    x: (Math.cos(angulo) * comprimento) / 2,
    y: (Math.sin(angulo) * comprimento) / 2,
  };
  return {
    a: ponta(x - ateAPonta.x, y - ateAPonta.y),
    b: ponta(x + ateAPonta.x, y + ateAPonta.y),
    comprimento,
    raio: altura / 2,
  };
}

/** O meio e a inclinação da peça, entre -90 e 90 graus: o texto nunca fica de cabeça para baixo. */
export function ondeEsta({ a, b }: Peca): Lugar {
  const angulo = Math.atan2(b.y - a.y, b.x - a.x);
  const volta = Math.abs(angulo) > Math.PI / 2 ? Math.sign(angulo) * Math.PI : 0;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, angulo: angulo - volta };
}

function cair(p: Ponta, limite: number): void {
  // O limite, menor que uma peça, não deixa ninguém atravessar outra de um passo para o outro.
  const anda = (valor: number) => Math.max(-limite, Math.min(limite, valor));
  const [vx, vy] = [anda((p.x - p.xAntes) * AR), anda((p.y - p.yAntes) * AR + GRAVIDADE)];
  p.xAntes = p.x;
  p.yAntes = p.y;
  p.x += vx;
  p.y += vy;
}

function raspar(p: Ponta): void {
  p.xAntes = p.x - (p.x - p.xAntes) * ATRITO;
}

/** Leva as pontas de volta à distância certa uma da outra. */
function esticar({ a, b, comprimento }: Peca): void {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const distancia = Math.hypot(dx, dy) || 1;
  const metade = (distancia - comprimento) / distancia / 2;
  a.x += dx * metade;
  a.y += dy * metade;
  b.x -= dx * metade;
  b.y -= dy * metade;
}

function ficarNaCaixa({ a, b, raio }: Peca, { largura, altura }: Medidas): void {
  for (const p of [a, b]) {
    p.x = Math.max(raio, Math.min(largura - raio, p.x));
    if (p.y < altura - raio) continue;
    p.y = altura - raio;
    raspar(p);
  }
}

/** A distância de uma ponta até o eixo de outra peça, e em que parte do eixo (0 em a, 1 em b). */
function ateOEixo(p: Ponta, { a, b }: Peca) {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const parte = Math.max(
    0,
    Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)),
  );
  const [x, y] = [p.x - a.x - dx * parte, p.y - a.y - dy * parte];
  return { parte, x, y, distancia: Math.hypot(x, y) };
}

/** Se uma ponta de p entrou em q, empurra as duas, cada uma na proporção de onde foi tocada. */
function separarPonta(p: Ponta, folga: number, q: Peca): void {
  const { parte, x, y, distancia } = ateOEixo(p, q);
  if (distancia >= folga || distancia === 0) return;
  const [pesoA, pesoB] = [1 - parte, parte];
  const empurrao = (folga - distancia) / distancia / (1 + pesoA ** 2 + pesoB ** 2);
  p.x += x * empurrao;
  p.y += y * empurrao;
  q.a.x -= x * empurrao * pesoA;
  q.a.y -= y * empurrao * pesoA;
  q.b.x -= x * empurrao * pesoB;
  q.b.y -= y * empurrao * pesoB;
  for (const tocada of [p, q.a, q.b]) raspar(tocada);
}

function separar(p: Peca, q: Peca): void {
  const folga = p.raio + q.raio;
  // Longe demais para se tocar: nem começa a conta.
  const alcance = (p.comprimento + q.comprimento) / 2 + folga;
  if (Math.abs(p.a.x + p.b.x - q.a.x - q.b.x) > 2 * alcance) return;
  if (Math.abs(p.a.y + p.b.y - q.a.y - q.b.y) > 2 * alcance) return;
  separarPonta(p.a, folga, q);
  separarPonta(p.b, folga, q);
  separarPonta(q.a, folga, p);
  separarPonta(q.b, folga, p);
}

/** Leva a peça na direção de quem a arrasta. O alvo não passa da caixa: a parede juntaria as pontas. */
function puxar({ peca: { a, b }, x, y }: Puxao, { largura, altura }: Medidas): void {
  const dx = Math.max(0, Math.min(largura, x)) - (a.x + b.x) / 2;
  const dy = Math.max(0, Math.min(altura, y)) - (a.y + b.y) / 2;
  for (const p of [a, b]) {
    p.x += dx * FORCA_DO_PUXAO;
    p.y += dy * FORCA_DO_PUXAO;
  }
}

/** Um passo da queda. Devolve quanto andou, em px, a ponta que mais andou. */
export function avancar(pecas: readonly Peca[], caixa: Medidas, puxao?: Puxao): number {
  const pontas = pecas.flatMap(({ a, b }) => [a, b]);
  for (const { a, b, raio } of pecas) for (const p of [a, b]) cair(p, raio / 2);
  if (puxao) puxar(puxao, caixa);
  for (let volta = 0; volta < VOLTAS; volta++) {
    for (const [i, p] of pecas.entries())
      for (let j = i + 1; j < pecas.length; j++) separar(p, pecas[j] as Peca);
    for (const peca of pecas) {
      esticar(peca);
      ficarNaCaixa(peca, caixa);
    }
  }
  return Math.max(0, ...pontas.map((p) => Math.hypot(p.x - p.xAntes, p.y - p.yAntes)));
}
