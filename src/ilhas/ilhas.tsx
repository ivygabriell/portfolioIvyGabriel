// Ponto de entrada do navegador: hidrata só as ilhas, e não a página inteira.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { createRoot, hydrateRoot } from 'react-dom/client';
import { CopiarEmail, type PropriedadesDoCopiarEmail } from './CopiarEmail';
import { Menu, type PropriedadesDoMenu } from './Menu';

// As propriedades vêm do HTML gerado (LugarDoMenu.tsx): a hidratação pede as mesmas do build.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="menu"]')) {
  const menu = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDoMenu;
  hydrateRoot(
    lugar,
    <Menu
      rotulo={menu.rotulo}
      abrir={menu.abrir}
      fechar={menu.fechar}
      itens={menu.itens}
      curriculo={menu.curriculo}
    />,
  );
}

// O lugar vem vazio, porque sem JavaScript o botão não existe: a ilha monta do zero, sem hidratar.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="copiar-email"]')) {
  const textos = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDoCopiarEmail;
  createRoot(lugar).render(
    <CopiarEmail copiar={textos.copiar} copiado={textos.copiado} naoCopiado={textos.naoCopiado} />,
  );
}

// Só depois da carga a rolagem fica suave (base.css): quem chega por um link com âncora já
// encontra a página na seção, em vez de ver tudo passar.
addEventListener('load', () => {
  document.documentElement.dataset.carregada = '';
});

// Quem abre um link com âncora chega à seção, e só depois a letra do site troca: o texto de cima
// muda de altura, e a seção sai do lugar. O navegador só corrige até a carga (#168). Daí em diante,
// a página volta à seção a cada mudança de altura, até a pessoa rolar.
function secaoNoLugar(): boolean {
  const secao = document.querySelector(':target');
  if (!secao) return false;
  const folga =
    parseFloat(getComputedStyle(secao).scrollMarginTop) +
    parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  const falta = secao.getBoundingClientRect().top - folga;
  // No alto e no fim, a página para antes: conta só o que ainda dá para rolar.
  const acima = -scrollY;
  const abaixo = document.documentElement.scrollHeight - innerHeight - scrollY;
  return Math.abs(Math.max(acima, Math.min(falta, abaixo))) < 1;
}
// Recarregar e voltar no histórico devolvem a rolagem de antes, e ela não é mexida. Quem rolou antes
// de este script começar também fica onde está.
const [abertura] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
let seguindo = abertura?.type === 'navigate' && (scrollY === 0 || secaoNoLugar());
const parar = () => {
  seguindo = false;
};
for (const gesto of ['wheel', 'touchmove', 'pointerdown', 'keydown'])
  addEventListener(gesto, parar, { capture: true, passive: true, once: true });
// Há quem role sem esses gestos: a barra de rolagem, o leitor de tela. Se a página já esteve na
// seção e a rolagem mudou, foi a pessoa.
let rolagemNaSecao: number | undefined;
function chegou(): boolean {
  const noLugar = secaoNoLugar();
  if (noLugar) rolagemNaSecao = scrollY;
  return noLugar;
}
addEventListener(
  'scroll',
  () => {
    if (!seguindo || chegou()) return;
    if (rolagemNaSecao !== undefined && rolagemNaSecao !== scrollY) parar();
  },
  { passive: true },
);
// Avisa quando a página muda de tamanho, antes de ela ser pintada.
new ResizeObserver(() => {
  if (!seguindo || chegou()) return;
  document.querySelector(':target')?.scrollIntoView({ behavior: 'instant' });
}).observe(document.documentElement);

// O Firefox não rola no foco quando ainda sobra uma linha do alvo à vista: um botão de duas
// linhas, com a letra grande, ficava com a de cima sob o cabeçalho (WCAG 2.4.11). Só rola quem está
// cortado, e as folgas são as do base.css. Os títulos ficam de fora: o foco deles vem da âncora,
// que já rola a página.
const FOCO_DE_TECLADO =
  ':is(main, footer) :is(a, button, input, select, textarea, summary):focus-visible';
// O anel de foco: 3 px de traço, afastado 3 px (base.css).
const ANEL = 6;
function apareceInteiro(alvo: Element): boolean {
  const cabecalho = document.querySelector('.cabecalho')?.getBoundingClientRect().bottom ?? 0;
  const { top, bottom } = alvo.getBoundingClientRect();
  return top - ANEL >= Math.max(cabecalho, 0) && bottom + ANEL <= innerHeight;
}
// Quem volta de outra janela recebe o foco de novo no mesmo elemento: ali a página não se mexe.
let focoAoSairDaJanela: Element | null = null;
addEventListener('blur', () => {
  focoAoSairDaJanela = document.activeElement;
});
document.addEventListener('focusin', ({ target }) => {
  const voltou = target === focoAoSairDaJanela;
  focoAoSairDaJanela = null;
  if (voltou || !(target instanceof Element) || !target.matches(FOCO_DE_TECLADO)) return;
  if (!apareceInteiro(target)) target.scrollIntoView({ block: 'nearest' });
});
