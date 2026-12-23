// A ilha do menu (R-01). O HTML gerado já traz os links, que funcionam sem JavaScript; com a
// ilha montada, até 1023 px, eles ficam atrás de um botão. Padrão Disclosure do APG:
// https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { Curriculo } from '../conteudo/curriculo';
import { LinkDoCurriculo } from '../paginas/LinkDoCurriculo';

export interface PropriedadesDoMenu {
  /** O nome da navegação, para o leitor de tela. */
  readonly rotulo: string;
  readonly abrir: string;
  readonly fechar: string;
  readonly itens: readonly { readonly ancora: string; readonly texto: string }[];
  /** O PDF do idioma, só com o menu aberto: fechado, ele está no topo e no contato (R-12). */
  readonly curriculo?: Curriculo & { readonly texto: string };
}

const LISTA = 'menu-lista';
// A mesma largura do Menu.css: daqui para cima, os links ficam à vista e não há botão.
const TELA_LARGA = '(width >= 1024px)';

// Não há nada para acompanhar: o valor muda uma vez só, do HTML gerado para o navegador.
const semAssinatura = () => () => {};

export function Menu({ rotulo, abrir, fechar, itens, curriculo }: PropriedadesDoMenu) {
  // No build e na hidratação vale o terceiro argumento (false); logo depois, o segundo.
  // Um useEffect que chamasse setMontada(true) faria o mesmo, mas o lint do React o recusa.
  // https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering
  const montada = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const [aberto, setAberto] = useState(false);
  const menu = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);

  // A lista some de repente quando a ilha monta e quando a tela encolhe (um tablet que gira); o
  // botão e o currículo somem quando ela alarga. Se o foco estava no que sumiu, vai para o que ficou à vista: o
  // botão na tela estreita, o primeiro link na larga. O foco em outro lugar não sai de lá.
  useEffect(() => {
    const lugar = menu.current;
    if (!montada || !lugar) return;
    const tela = matchMedia(TELA_LARGA);
    const levarAoQueFicou = () =>
      (tela.matches ? lugar.querySelector('a') : botao.current)?.focus();
    const guardarOFoco = () => {
      const ativo = document.activeElement;
      const soNaEstreita = ativo === botao.current || ativo?.closest('.menu-curriculo');
      const sumiu = soNaEstreita ? tela.matches : !tela.matches && lugar.contains(ativo);
      if (sumiu) levarAoQueFicou();
    };
    const aoMudarALargura = () => {
      setAberto(false);
      guardarOFoco();
    };
    // O Chromium tira o foco de quem some antes de avisar a mudança de largura: quando o aviso
    // chega, o foco já está no corpo da página. Quem some fica sem caixa; quem só perdeu o foco
    // (a janela saiu da frente, por exemplo) continua com ela, e nada muda. O foco que foi para
    // outro lugar também fica lá: só o que caiu no corpo da página volta ao menu.
    const aoPerderOFoco = (evento: FocusEvent) => {
      if ((evento.target as Element).getClientRects().length > 0) return;
      setTimeout(() => {
        if (document.activeElement === document.body) levarAoQueFicou();
      });
    };
    guardarOFoco();
    tela.addEventListener('change', aoMudarALargura);
    lugar.addEventListener('focusout', aoPerderOFoco);
    return () => {
      tela.removeEventListener('change', aoMudarALargura);
      lugar.removeEventListener('focusout', aoPerderOFoco);
    };
  }, [montada]);

  // Só com o menu aberto. Esc fecha e devolve o foco ao botão. A lista cobre a página: quando
  // o foco vai para fora do menu, ela fecha, para não esconder quem o recebeu (WCAG 2.4.11).
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    const aoReceberOFoco = (evento: FocusEvent) => {
      if (!menu.current?.contains(evento.target as Node)) setAberto(false);
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('focusin', aoReceberOFoco);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('focusin', aoReceberOFoco);
    };
  }, [aberto]);

  // O data-estado só existe com a ilha montada: o Menu.css e o Cabecalho.css contam com isso
  // para saber se os links ainda estão no cabeçalho.
  const estado = aberto ? 'aberto' : 'fechado';
  return (
    <nav ref={menu} className="menu" aria-label={rotulo} data-estado={montada ? estado : undefined}>
      {montada && (
        <button
          ref={botao}
          type="button"
          className="menu-botao"
          aria-expanded={aberto}
          aria-controls={LISTA}
          onClick={() => setAberto(!aberto)}
        >
          <svg className="menu-icone" viewBox="0 0 20 20" aria-hidden="true">
            <path d={aberto ? 'M2 2 18 18M18 2 2 18' : 'M1 4H19M1 10H19M1 16H19'} />
          </svg>
          {aberto ? fechar : abrir}
        </button>
      )}
      <ul id={LISTA} className="menu-lista">
        {itens.map(({ ancora, texto }) => (
          <li key={ancora}>
            {/* O navegador leva a rolagem e o foco ao h2 da seção, que tem tabindex="-1". */}
            <a className="menu-link" href={ancora} onClick={() => setAberto(false)}>
              {texto}
            </a>
          </li>
        ))}
        {curriculo && (
          <li className="menu-curriculo">
            {/* Baixar não leva a outro lugar da página: o menu fecha, e o foco volta ao botão. */}
            <LinkDoCurriculo
              curriculo={curriculo}
              texto={curriculo.texto}
              className="botao botao-principal"
              aoEscolher={() => {
                setAberto(false);
                botao.current?.focus();
              }}
            />
          </li>
        )}
      </ul>
    </nav>
  );
}
