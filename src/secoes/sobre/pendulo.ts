// A conta do balanço do crachá (R-19): duas molas, em graus e graus por segundo. Uma puxa o crachá
// de volta para baixo, como o peso num pêndulo; a outra o vira um pouco de lado enquanto ele corre.
interface Mola {
  readonly valor: number;
  readonly velocidade: number;
}

export interface Balanco {
  /** Para os lados, preso na barra. */
  readonly inclinacao: Mola;
  /** Em volta da fita, como quem mostra o verso. */
  readonly giro: Mola;
}

const QUIETA: Mola = { valor: 0, velocidade: 0 };
export const PARADO: Balanco = { inclinacao: QUIETA, giro: QUIETA };

/** A velocidade com que o crachá entra: chega a uns 15 graus e, na tela estreita, a uns 6. */
export const EMPURRAO = 60;
export const EMPURRAO_NA_TELA_ESTREITA = 24;

// A força puxa para o alvo, e o atrito gasta a velocidade.
const PESO = { forca: 13, atrito: 0.85 };
const FITA = { forca: 55, atrito: 8 };
// Quantos graus o crachá vira para cada grau por segundo, e até onde.
const VIRADA = 0.42;
const VIRADA_MAXIMA = 26;
// Quanto do caminho até a mão ele anda por segundo.
const PRESSA_DA_MAO = 16;

/** O número, sem passar do limite para nenhum dos lados. */
export const limitar = (numero: number, limite: number) =>
  Math.max(-limite, Math.min(limite, numero));

function puxar(mola: Mola, alvo: number, { forca, atrito }: typeof PESO, segundos: number): Mola {
  const aceleracao = (alvo - mola.valor) * forca - mola.velocidade * atrito;
  const velocidade = mola.velocidade + aceleracao * segundos;
  return { valor: mola.valor + velocidade * segundos, velocidade };
}

/** O quadro seguinte. Com a mão, o crachá vai até o ângulo dela; solto, sai com a velocidade que tinha. */
export function balancar({ inclinacao, giro }: Balanco, segundos: number, mao?: number): Balanco {
  let nova: Mola;
  if (mao === undefined) nova = puxar(inclinacao, 0, PESO, segundos);
  else {
    const velocidade = (mao - inclinacao.valor) * PRESSA_DA_MAO;
    nova = { valor: inclinacao.valor + velocidade * segundos, velocidade };
  }
  const virada = limitar(-nova.velocidade * VIRADA, VIRADA_MAXIMA);
  return { inclinacao: nova, giro: puxar(giro, virada, FITA, segundos) };
}
