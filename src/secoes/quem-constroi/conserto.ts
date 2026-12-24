// O conserto das letras (R-38), só em contas: dado o tempo desde a queda, onde estão a letra e o bot.
// Quem põe isto na página é a cena.ts. O tempo é em ms; as distâncias, em px, a partir do lugar de
// cada um: x para a direita, y para baixo.

/** O que a página mede quando a letra vai cair. */
export interface Medidas {
  /** Do centro da letra ao centro da vaga, ao lado do bot, onde ela deita. */
  readonly vaga: number;
  /** Do centro da letra ao chão. */
  readonly chao: number;
  /** Do centro da letra ao centro do bot no posto. */
  readonly posto: number;
  /** O raio do bot. */
  readonly raio: number;
  /** A altura da letra maiúscula. */
  readonly altura: number;
  /** Do centro da letra à beirada direita, que fica embaixo quando ela deita. */
  readonly lado: number;
}

// Quanto dura cada parte.
export const CAI = 600;
const QUICA = 260;
const ESPERA = 450;
const FILA = 420; // o que cada bot espera a mais do que o anterior
const AGACHA = 140;
const PEGA = 340;
const SOBE = 500;
const ENCAIXA = 240;
const DESCE = 260;
const VOLTA = 260;
const ASSENTA = 600;
const PULA = 500;

/** Quando começa cada parte do conserto, pela vez do bot na fila, de 0 a 3. */
export function tempos(vez: number) {
  const pega = CAI + QUICA + ESPERA + FILA * vez + AGACHA;
  const sobe = pega + PEGA;
  const desce = sobe + SOBE;
  const volta = desce + DESCE;
  return { agacha: pega - AGACHA, pega, sobe, desce, volta, posto: volta + VOLTA };
}
export const fimDoConserto = (vez: number) => tempos(vez).posto + ASSENTA;
export const FIM_DO_PULO = PULA + ASSENTA;

/** Quanto já passou de uma parte: 0 antes dela, 1 depois. */
const parte = (tempo: number, comeco: number, duracao: number) =>
  Math.min(1, Math.max(0, (tempo - comeco) / duracao));
/** Vai e volta uma vez, em arco. */
const arco = (quanto: number) => (quanto < 1 ? Math.sin(quanto * Math.PI) : 0);
const comecaETerminaDevagar = (quanto: number) => quanto * quanto * (3 - 2 * quanto);

/** Do centro da letra ao ponto mais baixo dela, com o giro em graus. */
function fundo(giro: number, { altura, lado }: Medidas): number {
  const radianos = (giro * Math.PI) / 180;
  return (altura / 2) * Math.cos(radianos) + lado * Math.sin(radianos);
}

export function letraEm(tempo: number, vez: number, medidas: Medidas) {
  const { pega, sobe, desce } = tempos(vez);
  const caiu = parte(tempo, 0, CAI);
  const soltou = 1 - (1 - caiu) ** 2;
  const pegou = comecaETerminaDevagar(parte(tempo, pega, PEGA));
  // O que falta para voltar ao lugar: 1 no colo do bot, 0 no título.
  const falta = (1 - parte(tempo, sobe, SOBE)) ** 2.6;

  // Deita ao cair, e o bot a põe quase em pé.
  const giro = 90 * soltou * (1 - 0.86 * pegou);
  const quique = arco(parte(tempo, CAI, QUICA)) * medidas.altura * 0.09;
  const altura = (medidas.chao - fundo(giro, medidas)) * caiu ** 2 - quique;
  const encaixe = arco(parte(tempo, desce, ENCAIXA)) * medidas.altura * 0.055;
  return {
    x: medidas.vaga * soltou * falta,
    y: (altura - 2 * medidas.raio * pegou) * falta - encaixe,
    giro: giro * falta,
  };
}

/** O bot amassa quando algo bate nele e balança até parar, como uma mola. */
function mola(tempo: number, batidas: readonly (readonly [quando: number, forca: number])[]) {
  const soma = batidas
    .filter(([quando]) => tempo > quando)
    .map(([quando, forca]) => [(tempo - quando) / 1000, forca] as const)
    .reduce((total, [s, forca]) => total + (forca / 18) * Math.exp(-6.5 * s) * Math.sin(18 * s), 0);
  return Math.min(0.17, Math.max(-0.17, soma));
}

export function botEm(tempo: number, vez: number, { vaga, chao, posto, raio, altura }: Medidas) {
  const { agacha, pega, sobe, desce, volta, posto: chegada } = tempos(vez);
  const entrou = comecaETerminaDevagar(parte(tempo, pega, PEGA));
  const subiu = 1 - (1 - parte(tempo, sobe, SOBE)) ** 2.6;
  const desceu = parte(tempo, desce, DESCE) ** 2;
  const voltou = parte(tempo, volta, VOLTA);
  // Para 2 px abaixo do pé da letra.
  const ateALetra = Math.max(0, chao - 2 * raio - altura / 2 - 2);
  return {
    x: ((vaga - posto) * entrou - vaga * subiu) * (1 - voltou),
    y: 0 - ateALetra * subiu * (1 - desceu) - arco(voltou) * raio * 0.55,
    amasso: mola(tempo, [
      [CAI, 5],
      [agacha, -5],
      [volta, 6],
      [chegada, 3],
    ]),
  };
}

/** O pulo de quem é clicado, sem sair do posto. */
export function puloEm(tempo: number, raio: number) {
  return {
    x: 0,
    y: 0 - arco(parte(tempo, 0, PULA)) * raio * 1.2,
    amasso: mola(tempo, [[PULA, 6]]),
  };
}
