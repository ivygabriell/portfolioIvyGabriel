// Ponto de entrada do navegador: hidrata só as ilhas, e não a página inteira.
// https://react.dev/reference/react-dom/client/hydrateRoot
import { createRoot, hydrateRoot } from 'react-dom/client';
import { CopiarEmail, type PropriedadesDoCopiarEmail } from './CopiarEmail';
import { Menu, type PropriedadesDoMenu } from './Menu';
import type { PropriedadesDeQuemConstroi } from './QuemConstroi';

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

// A faixa dos bots fica longe da abertura: o arquivo dela só é pedido quando ela está a uma tela de
// entrar (carga.margem-telas), e não pesa na abertura.
async function montarQuemConstroi(lugar: HTMLElement): Promise<void> {
  const faixa = JSON.parse(lugar.dataset.propriedades ?? '') as PropriedadesDeQuemConstroi;
  // Sem o arquivo (a rede caiu), a faixa do HTML já serve: fica parada, com as falas em texto.
  const ilha = await import('./QuemConstroi').catch(() => undefined);
  if (!ilha) return;
  hydrateRoot(
    lugar,
    <ilha.QuemConstroi
      titulo={faixa.titulo}
      dica={faixa.dica}
      fechar={faixa.fechar}
      bots={faixa.bots}
    />,
  );
}
for (const lugar of document.querySelectorAll<HTMLElement>('[data-ilha="quem-constroi"]')) {
  const observador = new IntersectionObserver(
    (entradas) => {
      if (!entradas.some(({ isIntersecting }) => isIntersecting)) return;
      observador.unobserve(lugar);
      void montarQuemConstroi(lugar);
    },
    { rootMargin: '100% 0px' },
  );
  observador.observe(lugar);
}

// A letra do site pode chegar depois da rolagem até a âncora: o texto de cima muda de altura, e a
// seção sai do lugar (#168). Com as letras prontas, a página volta à seção uma vez, a não ser que a
// pessoa já tenha começado a rolar. Recarregar e voltar no histórico devolvem a rolagem de antes.
// O h1 do topo fica de fora: nada acima dele muda de altura, e a volta só puxaria quem já rolou.
let comecouARolar = false;
for (const gesto of ['wheel', 'touchmove', 'pointerdown', 'keydown'])
  addEventListener(gesto, () => (comecouARolar = true), { capture: true, passive: true });
addEventListener('load', async () => {
  await document.fonts.ready;
  const [abertura] = performance.getEntriesByType('navigation') as PerformanceNavigationTiming[];
  if (abertura?.type === 'navigate' && !comecouARolar)
    document.querySelector(':target:not(h1)')?.scrollIntoView();
  // Só daqui em diante a rolagem fica suave (base.css): quem chega por um link com âncora já
  // encontra a página na seção, em vez de ver tudo passar.
  document.documentElement.dataset.carregada = '';
});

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
