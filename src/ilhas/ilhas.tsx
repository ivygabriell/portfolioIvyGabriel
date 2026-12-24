// Ponto de entrada do navegador: hidrata só o menu, e deixa as seções para o carregador.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { hydrateRoot } from 'react-dom/client';
import { carregarDePerto } from './carregador';
import { lerPropriedades } from './LugarDaIlha';
import { Menu, type PropriedadesDoMenu } from './Menu';

// As propriedades vêm do HTML gerado (LugarDoMenu.tsx): a hidratação pede as mesmas do build.
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="menu"]')) {
  const menu = lerPropriedades<PropriedadesDoMenu>(lugar);
  hydrateRoot(
    lugar,
    <Menu
      rotulo={menu.rotulo}
      abrir={menu.abrir}
      fechar={menu.fechar}
      marca={menu.marca}
      antes={menu.antes}
      depois={menu.depois}
      contato={menu.contato}
    />,
  );
}

carregarDePerto();

// A letra do site pode chegar depois da rolagem até a âncora: o texto de cima muda de altura, e a
// seção sai do lugar (#168). Com as letras prontas, a página volta à seção uma vez, a não ser que a
// pessoa já tenha tocado na página ou no teclado. Recarregar e voltar no histórico devolvem a rolagem
// de antes. O h1 do topo fica de fora: nada acima dele muda de altura, e a volta só puxaria quem já
// rolou. Dois limites aceitos: não vê o gesto feito antes de este script rodar, nem a rolagem que não
// passa por estes eventos, como pode ser a de um leitor de tela no celular (teste manual na #68).
let houveGesto = false;
for (const gesto of ['wheel', 'touchmove', 'pointerdown', 'keydown'])
  addEventListener(gesto, () => (houveGesto = true), { passive: true });
addEventListener('load', async () => {
  await document.fonts.ready;
  const [abertura] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (abertura?.type === 'navigate' && !houveGesto)
    document.querySelector(':target:not(h1)')?.scrollIntoView();
  // Só daqui em diante a rolagem fica suave (base.css): quem chega por um link com âncora já
  // encontra a página na seção, em vez de ver tudo passar.
  document.documentElement.dataset.carregada = '';
});

// O Firefox não rola no foco quando ainda sobra uma linha do alvo à vista: um botão de duas
// linhas, com a letra grande, ficava com a de cima fora da tela (WCAG 2.4.11). Só rola quem está
// cortado, e as folgas são as do base.css. Os títulos ficam de fora: o foco deles vem da âncora,
// que já rola a página.
const FOCO_DE_TECLADO =
  ':is(header, main, footer) :is(a, button, input, select, textarea, summary):focus-visible';
// O anel de foco: 3 px de traço, afastado 4 px (base.css).
const ANEL = 7;
function apareceInteiro(alvo: Element): boolean {
  const { top, bottom } = alvo.getBoundingClientRect();
  return top - ANEL >= 0 && bottom + ANEL <= innerHeight;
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
