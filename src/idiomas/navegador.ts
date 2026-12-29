// Ponto de entrada do navegador para o idioma (R-02), sem React: na raiz, leva ao idioma do
// navegador; nas outras páginas, faz o link do outro idioma levar à seção que se vê. Sem
// JavaScript, os links do HTML continuam funcionando: a raiz mostra os dois idiomas, e o
// link leva ao início do outro.
import { comASecao, ehAncora, idiomaDoNavegador } from './escolher';
import { INICIO } from './textos';
import { SECOES } from './tipos';

/** O que o script usa da janela: injetado, para o teste trocar a navegação de verdade. */
export interface Janela {
  readonly navigator: { readonly languages: readonly string[] };
  readonly location: { hash: string; href: string; replace: (destino: string) => void };
  readonly history: Pick<History, 'state' | 'replaceState'>;
  readonly innerHeight: number;
  addEventListener: (
    tipo: 'hashchange' | 'scroll' | (typeof GESTOS)[number],
    ouvinte: () => void,
    opcoes?: AddEventListenerOptions,
  ) => void;
  requestAnimationFrame: (aoDesenhar: () => void) => number;
  cancelAnimationFrame: (pedido: number) => void;
}

// Com tantos quadros seguidos sem rolagem (167 ms a 60 Hz), a página parou. Em quadros, e não em
// ms: uma ilha que monta no meio do caminho atrasa os dois juntos. O Safari só tem o scrollend desde
// a versão 26.2.
const PAROU = 10;
// Em px: até aqui, a pessoa continua onde chegou.
const FOLGA = 32;
// O que a pessoa faz antes de a página rolar por ela.
const GESTOS = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;

export function iniciar(documento: Document, janela: Janela): void {
  if (documento.querySelector('[data-escolher-idioma]')) {
    const idioma = idiomaDoNavegador(janela.navigator.languages);
    if (idioma) janela.location.replace(INICIO[idioma]);
    // Só a raiz que fica pede as fontes (fontes.css): o salto cancelaria os pedidos.
    else documento.documentElement.dataset.parada = '';
    return;
  }

  const links = [...documento.querySelectorAll<HTMLAnchorElement>('a[data-trocar-idioma]')];
  let apontada = '';
  const apontar = (ancora: string) => {
    if (ancora === apontada) return;
    apontada = ancora;
    for (const link of links)
      link.setAttribute('href', comASecao(link.getAttribute('href') ?? '', ancora));
  };

  const titulo = (id: string) => documento.getElementById(id)?.getBoundingClientRect();
  // Da seção, e não do título: o do ecossistema fica preso na tela enquanto a página anda.
  const altoDaSecao = (id: string) =>
    documento.getElementById(id)?.closest('main > *')?.getBoundingClientRect().top ?? NaN;
  // Com o nome do topo na tela, a pessoa está no alto. Dali para baixo, vale a última seção que passou
  // do meio da tela: no rodapé, que não é seção, é o contato.
  const secaoAVista = () =>
    (titulo('topo')?.bottom ?? 0) > 0
      ? undefined
      : SECOES.findLast((id) => altoDaSecao(id) <= janela.innerHeight / 2);

  // Quem rola para longe da seção do endereço a tira dele (#247 e #239): com ela ali, o link do idioma
  // e, no Chromium e no WebKit, a recarga levariam a pessoa de volta. O replaceState não rola a
  // página, não cria entrada no histórico e não muda o :target, que segura a abertura do topo.
  // Sem um gesto, quem moveu a página foi o navegador, que ainda chegava à seção, ou ela mesma, que muda
  // de altura quando uma ilha monta: a âncora fica, e o lugar de chegada acompanha.
  let tocou = false;
  let chegada: number | undefined;
  let escolhida = '';
  // O endereço muda antes do hashchange: quem chegar primeiro, ele ou o fim de uma rolagem de antes,
  // vê a seção nova. O gesto que a escolheu não conta.
  function verAEscolhida(): void {
    if (janela.location.hash === escolhida) return;
    escolhida = janela.location.hash;
    tocou = false;
    chegada = undefined;
    apontar(escolhida);
  }
  function aoParar(): void {
    verAEscolhida();
    const { hash, href } = janela.location;
    const id = hash.slice(1);
    const vista = secaoAVista();
    const lugar = titulo(id);
    // A âncora de uma seção que esta página não tem fica no endereço.
    if (ehAncora(hash) && lugar) {
      const alto = altoDaSecao(id);
      const chegou = lugar.top >= 0 && lugar.top < janela.innerHeight;
      if (!tocou || chegada === undefined) chegada = chegou ? alto : NaN;
      if (!tocou || Math.abs(alto - chegada) <= FOLGA) return;
      janela.history.replaceState(janela.history.state, '', href.slice(0, -hash.length));
      escolhida = '';
    }
    apontar(vista ? `#${vista}` : '');
  }

  let quadro = 0;
  function esperarParar(): void {
    let parados = 0;
    janela.cancelAnimationFrame(quadro);
    quadro = janela.requestAnimationFrame(function contar() {
      parados += 1;
      if (parados < PAROU) quadro = janela.requestAnimationFrame(contar);
      else aoParar();
    });
  }
  function irParaAAncora(): void {
    verAEscolhida();
    esperarParar();
  }
  // Também sem âncora: no Voltar, o WebKit devolve a rolagem antes de o script ouvir.
  irParaAAncora();
  janela.addEventListener('hashchange', irParaAAncora);
  janela.addEventListener('scroll', esperarParar);
  const tocar = () => {
    tocou = true;
  };
  for (const gesto of GESTOS) janela.addEventListener(gesto, tocar, { passive: true });
  // Quem clica com a página ainda andando, ou sem gesto nenhum antes, como o leitor de tela.
  for (const link of links)
    link.addEventListener('click', () => {
      tocar();
      aoParar();
    });
}

iniciar(document, window);
