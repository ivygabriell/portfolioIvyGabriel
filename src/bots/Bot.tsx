// O bot do site (R-38, design-system.md, "O bot"): um círculo de cor chapada com dois olhos, sem
// boca. É um só para todas as seções, que escolhem a cor e o tamanho pelo nome. É enfeite: o leitor
// de tela não o anuncia. Sai do build parado, olhando para a frente; quem o move é o useOlhos.
import { caminhoDoOlho, type Olhar } from './olhos';

/** Os quatro papéis, o laranja do topo e as três cores claras das habilidades. */
export const CORES = [
  'lead',
  'designer',
  'builder',
  'revisao',
  'topo',
  'ferramentas',
  'metodologias',
  'idiomas',
] as const;
export type CorDoBot = (typeof CORES)[number];

/** Um tamanho para cada lugar da tabela do catálogo: o Bot.css tem a medida dos dois desenhos. */
export const TAMANHOS = [
  'topo',
  'topo-ivy',
  'projetos',
  'ecossistema',
  'quem-constroi',
  'habilidades',
  'experiencia',
  'cracha',
  'certificacoes',
  'rodape',
] as const;
export type TamanhoDoBot = (typeof TAMANHOS)[number];

const LADOS = [-1, 1] as const;

function ParDeOlhos({ olhar }: { olhar?: Olhar }) {
  return LADOS.map((lado) => (
    <path key={lado} className="bot-olho" data-olho={lado} d={caminhoDoOlho(lado, olhar)} />
  ));
}

interface PropriedadesDoBot {
  cor: CorDoBot;
  /** Sem ele, o bot ocupa a largura de quem o contém. */
  tamanho?: TamanhoDoBot;
  /** Para onde olha quem fica sempre parado, sem o useOlhos. Sem ele, para a frente. */
  olhar?: Olhar;
}

export function Bot({ cor, tamanho, olhar }: PropriedadesDoBot) {
  const classeDoTamanho = tamanho ? ` bot-tamanho-${tamanho}` : '';
  return (
    <svg
      className={`bot bot-cor-${cor}${classeDoTamanho}`}
      viewBox="0 0 200 200"
      aria-hidden="true"
      data-bot=""
    >
      <circle className="bot-corpo" cx="100" cy="100" r="97" />
      <ParDeOlhos olhar={olhar} />
    </svg>
  );
}

/**
 * Só os olhos, para o rosto que é a seção inteira (Contato). Ocupa a largura de quem o contém. O
 * "slice" deixa o desenho do tamanho da largura, com os olhos no meio, quando a altura é menor.
 */
export function Olhos({ cor }: { cor: CorDoBot }) {
  return (
    <svg
      className={`bot bot-cor-${cor}`}
      viewBox="0 0 200 200"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-bot=""
    >
      <ParDeOlhos />
    </svg>
  );
}
