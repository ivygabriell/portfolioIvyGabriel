// A grade da bancada de habilidades (design-system.md, 2A), calculada no build. O CSS só aplica
// o resultado, por atributos data-*: o HTML fica na ordem do conteúdo, e a grade não deixa
// buraco com qualquer número de categorias.
//
// - Em duas colunas: dois por linha; o módulo sozinho na linha cresce até a largura toda, e a
//   rede ocupa sempre a largura toda.
// - Em três colunas: três por linha, e o último de cada grupo cresce até fechar a linha. A rede
//   ocupa as colunas 2 e 3 por duas linhas, com o módulo de antes e o de depois empilhados na
//   coluna 1. Com um vizinho só, ele se estica pelas duas linhas; sem nenhum, a rede ocupa a
//   largura toda.
// - As linhas entre as linhas da grade descem em zigue-zague: da linha 1 para a 2, do último
//   módulo; da 2 para a 3, do primeiro; e assim por diante. No trio da rede, a ligação desce do
//   módulo de antes para o de depois, na coluna 1. A linha sai do centro da primeira ou da
//   última coluna do módulo, e por isso sempre chega a outro módulo.

/** De que ponta do módulo a linha desce: da primeira coluna dele ou da última. */
export type Lado = 'primeira' | 'ultima';

interface LugarNaGrade {
  /** Quantas colunas o módulo ocupa. */
  largura: number;
  /** Liga ao vizinho da direita, na mesma linha. */
  ligaADireita: boolean;
  /** Uma linha desce dele até a linha de baixo, saindo desta ponta. */
  desce: Lado | undefined;
}

interface LugarEmTres extends LugarNaGrade {
  /** Quantas linhas o módulo ocupa: 2 na rede e no vizinho que fica sozinho ao lado dela. */
  altura: number;
  /** A rede começa na coluna 2, com os vizinhos na coluna 1. */
  colunaDaRede: boolean;
}

export interface LugarDoModulo {
  readonly duas: Readonly<LugarNaGrade>;
  readonly tres: Readonly<LugarEmTres>;
}

/** O lugar de um módulo que existe: os índices vêm das próprias categorias. */
export function lugarDe<T>(lugares: readonly T[], indice: number): T {
  const lugar = lugares[indice];
  if (lugar === undefined) throw new Error(`a bancada não tem o módulo ${indice}`);
  return lugar;
}

/** Põe os módulos em linhas de `porLinha`; o último de cada linha cresce até fechá-la. */
function emLinhas(
  indices: readonly number[],
  porLinha: number,
  lugares: readonly LugarNaGrade[],
  linhas: number[][],
): void {
  for (let inicio = 0; inicio < indices.length; inicio += porLinha) {
    const linha = indices.slice(inicio, inicio + porLinha);
    linha.forEach((indice, posicao) => {
      const lugar = lugarDe(lugares, indice);
      const ultimo = posicao === linha.length - 1;
      lugar.largura = ultimo ? porLinha - posicao : 1;
      lugar.ligaADireita = !ultimo;
    });
    linhas.push(linha);
  }
}

/** Marca a linha que desce de cada linha da grade, menos da última e das que `pular` diz. */
function zigueZague(
  linhas: readonly (readonly number[])[],
  lugares: readonly LugarNaGrade[],
  pular: (numero: number) => boolean = () => false,
): void {
  linhas.slice(0, -1).forEach((linha, numero) => {
    if (pular(numero)) return;
    const lado: Lado = numero % 2 === 0 ? 'ultima' : 'primeira';
    const ponta = lado === 'ultima' ? linha.length - 1 : 0;
    lugarDe(lugares, lugarDe(linha, ponta)).desce = lado;
  });
}

function emDuas(categorias: readonly { rede: boolean }[]): LugarNaGrade[] {
  const lugares = categorias.map(() => ({ largura: 1, ligaADireita: false, desce: undefined }));
  const linhas: number[][] = [];
  let pendentes: number[] = [];
  const fechar = () => {
    emLinhas(pendentes, 2, lugares, linhas);
    pendentes = [];
  };
  categorias.forEach(({ rede }, indice) => {
    if (rede) {
      // A rede fecha a linha de antes e fica sozinha na dela, na largura toda.
      fechar();
      emLinhas([indice], 2, lugares, linhas);
    } else pendentes.push(indice);
  });
  fechar();
  zigueZague(linhas, lugares);
  return lugares;
}

function emTres(categorias: readonly { rede: boolean }[]): LugarEmTres[] {
  const lugares: LugarEmTres[] = categorias.map(() => ({
    largura: 1,
    altura: 1,
    colunaDaRede: false,
    ligaADireita: false,
    desce: undefined,
  }));
  const indices = categorias.map((_, indice) => indice);
  const linhas: number[][] = [];
  const daRede = categorias.findIndex(({ rede }) => rede);
  if (daRede < 0) {
    emLinhas(indices, 3, lugares, linhas);
    zigueZague(linhas, lugares);
    return lugares;
  }

  const antes = daRede > 0 ? daRede - 1 : undefined;
  const depois = daRede + 1 < categorias.length ? daRede + 1 : undefined;
  emLinhas(indices.slice(0, antes ?? daRede), 3, lugares, linhas);
  const primeiraDoTrio = linhas.length;
  const vizinhos = [antes, depois].filter((indice) => indice !== undefined);
  const rede = lugarDe(lugares, daRede);
  if (vizinhos.length === 0) {
    rede.largura = 3;
    linhas.push([daRede]);
  } else {
    rede.largura = 2;
    rede.altura = 2;
    rede.colunaDaRede = true;
    for (const indice of vizinhos) {
      const vizinho = lugarDe(lugares, indice);
      vizinho.ligaADireita = true;
      // Um vizinho só se estica pelas duas linhas da rede; dois dividem a altura dela.
      vizinho.altura = 3 - vizinhos.length;
    }
    // Com um vizinho só, ele é o de cima e o de baixo: as duas linhas do trio são ele e a rede.
    const deCima = lugarDe(vizinhos, 0);
    const deBaixo = lugarDe(vizinhos, vizinhos.length - 1);
    linhas.push([deCima, daRede], [deBaixo, daRede]);
    if (vizinhos.length === 2) lugarDe(lugares, deCima).desce = 'primeira';
  }
  emLinhas(indices.slice((depois ?? daRede) + 1), 3, lugares, linhas);
  // A ligação de dentro do trio já foi marcada; com um vizinho só, não há ligação ali.
  zigueZague(linhas, lugares, (numero) => vizinhos.length > 0 && numero === primeiraDoTrio);
  return lugares;
}

/** O lugar de cada módulo nas grades de duas e de três colunas, na ordem das categorias. */
export function montarBancada(categorias: readonly { rede: boolean }[]): LugarDoModulo[] {
  // O conteúdo já recusa a segunda rede (validar.ts); aqui, as duas grades divergiriam.
  if (categorias.filter(({ rede }) => rede).length > 1)
    throw new Error('a bancada recebeu duas redes, e só uma categoria pode ter rede: true');
  const duas = emDuas(categorias);
  const tres = emTres(categorias);
  return categorias.map((_, indice) => ({
    duas: lugarDe(duas, indice),
    tres: lugarDe(tres, indice),
  }));
}

/** O lugar do módulo em cada grade, nas palavras que o CSS lê: "largura-2 liga desce-ultima". */
export function palavrasDoLugar({ duas, tres }: LugarDoModulo): { duas: string; tres: string } {
  const comuns = (lugar: LugarNaGrade) => [
    lugar.ligaADireita && 'liga',
    lugar.desce && `desce-${lugar.desce}`,
  ];
  const palavras = (lista: (string | false | undefined)[]) => lista.filter(Boolean).join(' ');
  return {
    duas: palavras([`largura-${duas.largura}`, ...comuns(duas)]),
    tres: palavras([
      `largura-${tres.largura}`,
      tres.altura > 1 && `altura-${tres.altura}`,
      tres.colunaDaRede && 'coluna-2',
      ...comuns(tres),
    ]),
  };
}
