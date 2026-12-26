// A conta da viagem do Ecossistema (R-37), sem tocar na página: quanto se rolou diz em que momento a
// viagem está, e o momento diz onde a câmera fica e o que aparece. A câmera é o mapa inteiro, que
// anda e cresce por trás da tela. As medidas são as do desenho, em px do mapa.
interface Ponto {
  x: number;
  y: number;
}

/** Entre duas paradas: de qual saiu, e quanto já andou até a seguinte, de 0 a 1. */
export interface Momento {
  de: number;
  andou: number;
}

/** O que a página mede a cada quadro. */
export interface Medidas {
  desktop: boolean;
  /** A largura do mapa e a altura da cena, que é a da tela. */
  largura: number;
  altura: number;
  alturaDoMapa: number;
  /** O centro do disco de cada projeto do caminho, no mapa, e o raio deles. */
  discos: readonly Ponto[];
  raio: number;
  /** Até onde o título e a frase da abertura descem. */
  fimDoTitulo: number;
  /** Quanto a maior das frases sobe do pé da tela, e quanto sobe a que acompanha o mapa. */
  frase: number;
  fraseDoMapa: number;
  /** Quanto o nome do método desce abaixo do mapa. Cresce com a letra de quem lê. */
  nomeDoMetodo: number;
}

/** Onde o mapa fica: deslocado em px e aumentado, a partir do canto de cima à esquerda. */
export interface Camera extends Ponto {
  escala: number;
}

const entre0e1 = (valor: number) => Math.max(0, Math.min(1, valor));
/** Sai devagar e chega devagar. */
const suave = (parte: number) => parte * parte * (3 - 2 * parte);
const misturar = (a: number, b: number, parte: number) => a + (b - a) * parte;

// De cada trecho da rolagem, os 28% do começo e os 12% do fim são parados, para dar tempo de ler.
const ESPERA = 0.28;
const ANDA = 0.6;

/** O momento da viagem, pela parte da seção que já rolou. Depois do último projeto vem o mapa. */
export function momentoDa(rolou: number, projetos: number): Momento {
  const posicao = entre0e1(rolou) * projetos;
  const de = Math.min(projetos - 1, Math.floor(posicao));
  return { de, andou: suave(entre0e1((posicao - de - ESPERA) / ANDA)) };
}

// O espaço entre a cena e os textos, e o menor disco: numa parada, em que a ilustração tem de se
// ver, e no mapa inteiro, em que basta reconhecer cada projeto pela cor.
const FOLGA = 8;
const DISCO_MINIMO = 96;
const DISCO_MINIMO_NO_MAPA = 24;
// Até onde o mapa encolhe para guardar em volta dele o espaço do desenho.
const MAPA_FOLGADO = 0.5;

/** Se os textos cabem inteiros, com um disco pequeno entre eles, e o mapa não fica minúsculo. */
export function cabeNaTela(medidas: Medidas): boolean {
  const { altura, raio, fimDoTitulo, frase, fraseDoMapa } = medidas;
  const textos = fimDoTitulo + Math.max(frase, fraseDoMapa);
  const noMapa = 2 * raio * longe(medidas).escala;
  return textos + DISCO_MINIMO <= altura && noMapa >= DISCO_MINIMO_NO_MAPA;
}

/** Onde o disco de uma parada fica na tela, e de que tamanho: menor, se a janela for baixa. */
function alvoDaParada(medidas: Medidas): Camera {
  const { desktop, largura, altura, raio, fimDoTitulo, frase } = medidas;
  const teto = fimDoTitulo + FOLGA;
  // No desktop, a frase fica ao lado do disco; no celular, embaixo.
  const chao = altura - FOLGA - (desktop ? 0 : frase);
  const escala = Math.min(desktop ? 2.35 : 2.1, (chao - teto) / 2 / raio);
  const meio = altura * (desktop ? 0.5 : 0.37);
  return {
    x: largura * (desktop ? 0.735 : 0.5),
    y: Math.max(teto + raio * escala, Math.min(chao - raio * escala, meio)),
    escala,
  };
}

/** O mapa inteiro, no meio da largura, entre o título e a frase. */
function longe(medidas: Medidas): Camera {
  const { desktop, largura, altura, alturaDoMapa, fimDoTitulo, fraseDoMapa, nomeDoMetodo } =
    medidas;
  // A unidade do desenho: o mapa tem 93,75 delas de largura no desktop.
  const u = largura / 93.75;
  // O espaço do desenho para o nome do método, ou mais, se a letra for maior.
  const doNome = Math.max(desktop ? 6.2 * u : 44, nomeDoMetodo);
  const entre = (y: number, embaixo: number): Camera => {
    const escala = Math.min(1, (altura - y - embaixo) / (alturaDoMapa + doNome));
    return { x: (largura - largura * escala) / 2, y, escala };
  };
  const [titulo, frase] = [fimDoTitulo + FOLGA, fraseDoMapa + FOLGA];
  const doDesenho = desktop
    ? entre(Math.max(92, 7.6 * u, titulo), Math.max(78, frase))
    : entre(Math.max(150, titulo), Math.max(290, frase));
  // Em tela baixa, ou sem a frase do método, o mapa usa todo o espaço que os textos deixam.
  const apertado = doDesenho.escala < MAPA_FOLGADO || fraseDoMapa === 0;
  return apertado ? entre(titulo, frase) : doDesenho;
}

export function cameraEm({ de, andou }: Momento, medidas: Medidas): Camera {
  const alvo = alvoDaParada(medidas);
  const com = (disco: Ponto, escala: number): Camera => ({
    x: alvo.x - disco.x * escala,
    y: alvo.y - disco.y * escala,
    escala,
  });
  const deste = medidas.discos[de] ?? { x: 0, y: 0 };
  const seguinte = medidas.discos[de + 1];
  if (seguinte) {
    // Entre dois projetos, o ponto que a câmera segue anda de um disco ao outro, e ela recua um
    // pouco no meio, para se ver de onde saiu e aonde vai.
    const seguido = {
      x: misturar(deste.x, seguinte.x, andou),
      y: misturar(deste.y, seguinte.y, andou),
    };
    return com(seguido, alvo.escala * (1 - Math.sin(andou * Math.PI) * 0.22));
  }
  const [perto, doMapa] = [com(deste, alvo.escala), longe(medidas)];
  return {
    x: misturar(perto.x, doMapa.x, andou),
    y: misturar(perto.y, doMapa.y, andou),
    escala: misturar(perto.escala, doMapa.escala, andou),
  };
}

/** O que está à vista. Muda poucas vezes na viagem, e é só então que o React desenha de novo. */
export interface Quadro {
  /** A parada da frase: o número do projeto no caminho ou, depois do último, o do mapa. */
  cena: number;
  titulo: boolean;
  /** Os nomes, o anel e o projeto do método, que só entram com o mapa inteiro. */
  mapa: boolean;
  discos: boolean[];
  linhas: boolean[];
  bots: boolean[];
}

/** Do último projeto ao mapa, a câmera já se afastou o bastante para os outros voltarem. */
export const seAfasta = ({ de, andou }: Momento, projetos: number): boolean =>
  de === projetos - 1 && andou > 0.25;

export function quadroDe(momento: Momento, projetos: number): Quadro {
  const { de, andou } = momento;
  const cena = de + (andou > 0.5 ? 1 : 0);
  const ultima = de === projetos - 1;
  const mapa = cena === projetos;
  const deCada = (aparece: (i: number) => boolean) =>
    Array.from({ length: projetos }, (_, i) => seAfasta(momento, projetos) || aparece(i));
  return {
    cena,
    titulo: mapa || de + andou <= 0.12,
    mapa,
    discos: deCada((i) => (i === de && andou < 0.6) || i === de + 1),
    linhas: deCada((i) => !ultima && i === de && andou < 0.7),
    // Um bot só viaja com a câmera: o primeiro.
    bots: deCada((i) => i === 0 && !ultima),
  };
}

// No mapa, cada bot descansa 0,55 s, vai de um projeto ao seguinte em 2,7 s, e assim por diante.
const DESCANSO = 0.55;
const CAMINHADA = 2.7;
const TRECHO = DESCANSO + CAMINHADA;

/** Em que linha um bot está depois de tantos segundos, e quanto já andou nela, de 0 a 1. */
export function rondaDo(bot: number, segundos: number, projetos: number) {
  // Um em cada linha, e um pouco fora de compasso.
  const tempo = (segundos + bot * (TRECHO + 0.35)) % (projetos * TRECHO);
  const linha = Math.floor(tempo / TRECHO);
  return { linha, andou: suave(entre0e1((tempo - linha * TRECHO - DESCANSO) / CAMINHADA)) };
}
