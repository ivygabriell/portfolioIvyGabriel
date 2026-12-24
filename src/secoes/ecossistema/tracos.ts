// As linhas do mapa do Ecossistema (R-37), em porcentagem do tamanho dele: 0 0 é o canto de cima à
// esquerda, e 100 100, o de baixo à direita. O desenho é um no celular e outro no desktop. O lugar
// dos discos, que é onde cada linha começa e acaba, está no Ecossistema.css.

/** Os lugares do caminho, na ordem. Com dois projetos, o do meio fica vazio. */
export type Lugar = 'inicio' | 'meio' | 'fim';
const LUGARES: Readonly<Record<number, readonly Lugar[]>> = {
  2: ['inicio', 'fim'],
  3: ['inicio', 'meio', 'fim'],
};

/** Os lugares para tantos projetos, sem contar o do método. O desenho não prevê mais de três. */
export const lugaresPara = (projetos: number): readonly Lugar[] | undefined => LUGARES[projetos];

export const TELAS = ['celular', 'desktop'] as const;
interface Desenho {
  /** De um projeto ao seguinte e, na última, a volta ao primeiro. */
  readonly linhas: Readonly<Record<number, readonly string[]>>;
  /** O anel do método, em volta do caminho. */
  readonly anel: { cx: number; cy: number; rx: number; ry: number };
}

export const TRACOS: Readonly<Record<(typeof TELAS)[number], Desenho>> = {
  celular: {
    linhas: {
      2: ['M25 17C88 14 92 68 27 66', 'M27 66Q8 42 25 17'],
      3: ['M25 17Q62 16 74 41', 'M74 41Q76 66 27 66', 'M27 66Q8 42 25 17'],
    },
    anel: { cx: 50, cy: 44, rx: 49, ry: 44 },
  },
  desktop: {
    linhas: {
      2: ['M20 55C26 18 74 18 80 55', 'M80 55Q50 90 20 55'],
      3: ['M20 55Q30 24 50 27', 'M50 27Q70 24 80 55', 'M80 55Q50 90 20 55'],
    },
    anel: { cx: 50, cy: 49, rx: 48.5, ry: 46 },
  },
};
