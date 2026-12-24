// O carregador das seções (R-36): o JavaScript de uma seção só é pedido quando ela chega a uma tela
// de distância. A seção com movimento tem um arquivo <Nome>.ilha.tsx na pasta dela, que exporta
// montar(lugar), e marca o lugar no HTML com <LugarDaIlha>. Não há lista para editar.
export interface ArquivoDaIlha {
  readonly montar: (lugar: HTMLElement) => void;
}
type Ilhas = Readonly<Record<string, () => Promise<ArquivoDaIlha>>>;

// O Vite troca esta chamada por um import() para cada arquivo que acha no build.
// https://vite.dev/guide/features#glob-import
const DAS_SECOES = import.meta.glob<ArquivoDaIlha>('../secoes/*/*.ilha.tsx');

/** ../secoes/contato/Contato.ilha.tsx → contato, a pasta da seção. */
const secaoDe = (arquivo: string) => arquivo.split('/').at(-2) ?? '';

export function carregarDePerto(ilhas: Ilhas = DAS_SECOES): void {
  const pedir = new Map(Object.entries(ilhas).map(([arquivo, ilha]) => [secaoDe(arquivo), ilha]));

  async function montar(lugar: HTMLElement): Promise<void> {
    // Se o arquivo não chega (a rede caiu), a seção fica como veio no HTML, parada e completa.
    const ilha = await pedir
      .get(lugar.dataset.ilha ?? '')?.()
      .catch(() => undefined);
    if (!ilha) return;
    ilha.montar(lugar);
    // Diz a quem testa que a ilha montou: uma seção que só se anima não tem outro sinal.
    lugar.dataset.montada = '';
  }

  const lugares = [...document.querySelectorAll<HTMLElement>('[data-ilha]')].filter((lugar) =>
    pedir.has(lugar.dataset.ilha ?? ''),
  );
  if (lugares.length === 0) return;
  // Um vigia só, que avisa quando um dos lugares entra na tela ou chega a uma tela dela.
  const vigia = new IntersectionObserver(
    (entradas) => {
      for (const { target, isIntersecting } of entradas) {
        if (!isIntersecting) continue;
        vigia.unobserve(target);
        void montar(target as HTMLElement);
      }
    },
    { rootMargin: '100% 0px' },
  );
  for (const lugar of lugares) vigia.observe(lugar);
}
