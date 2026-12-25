// A ilha do menu (R-01). O HTML gerado já traz os links, que funcionam sem JavaScript; com a
// ilha montada, abaixo de 1000 px, eles ficam atrás de um botão. Enquanto ela não monta, no lugar do
// botão há um link para a lista, que o Menu.css mostra quando é o alvo (:target): se o script
// demorar ou não chegar, o menu abre assim mesmo. Padrão Disclosure do APG:
// https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

export interface PropriedadesDoMenu {
  /** O nome da navegação, para o leitor de tela. */
  readonly rotulo: string;
  readonly abrir: string;
  readonly fechar: string;
  /** O primeiro nome, no meio da lista a partir de 1000 px: é enfeite. */
  readonly marca: string;
  readonly antes: readonly ItemDoMenu[];
  readonly depois: readonly ItemDoMenu[];
  /** O texto do link do contato, só abaixo de 1000 px: no desktop, ele é um botão do cabeçalho. */
  readonly contato: string;
}

interface ItemDoMenu {
  readonly ancora: string;
  readonly texto: string;
}

const LISTA = 'menu-lista';
// A mesma largura do Menu.css: daqui para cima, os links ficam à vista e não há botão.
const TELA_LARGA = '(width >= 1000px)';

// Não há nada para acompanhar: o valor muda uma vez só, do HTML gerado para o navegador.
const semAssinatura = () => () => {};

// O link que faz as vezes do botão, antes de a ilha montar, abre a lista pelo endereço.
const abertaPeloLink = () => location.hash === `#${LISTA}`;

export function Menu(propriedades: PropriedadesDoMenu) {
  const { rotulo, abrir, fechar, marca, antes, depois, contato } = propriedades;
  // No build e na hidratação vale o terceiro argumento (false); logo depois, o segundo.
  // Um useEffect que chamasse setMontada(true) faria o mesmo, mas o lint do React o recusa.
  // https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering
  const montada = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  // Até a pessoa mexer no menu montado, a lista que o link abriu continua aberta.
  const [escolha, setEscolha] = useState<boolean>();
  const aberto = escolha ?? (montada && abertaPeloLink());
  const menu = useRef<HTMLElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const focoNoLink = useRef(false);

  // A lista some de repente quando a ilha monta e quando a tela encolhe (um tablet que gira); o
  // botão e o contato somem quando ela alarga. Se o foco estava no que sumiu, vai para o que ficou à
  // vista: o botão na tela estreita, o primeiro link na larga. O foco em outro lugar não sai de lá.
  useEffect(() => {
    const lugar = menu.current;
    if (!lugar) return;
    // O link sai da página quando o botão entra: o foco que estava nele passa para o botão.
    if (!montada) {
      focoNoLink.current = document.activeElement?.matches('.menu-botao') ?? false;
      return;
    }
    if (focoNoLink.current) botao.current?.focus();
    const tela = matchMedia(TELA_LARGA);
    const levarAoQueFicou = () =>
      (tela.matches ? lugar.querySelector('a') : botao.current)?.focus();
    const guardarOFoco = () => {
      const ativo = document.activeElement;
      const soNaEstreita = ativo === botao.current || ativo?.closest('.menu-contato');
      const sumiu = soNaEstreita ? tela.matches : !tela.matches && lugar.contains(ativo);
      if (sumiu) levarAoQueFicou();
    };
    const aoMudarALargura = () => {
      setEscolha(false);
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
    if (!abertaPeloLink()) guardarOFoco();
    tela.addEventListener('change', aoMudarALargura);
    lugar.addEventListener('focusout', aoPerderOFoco);
    return () => {
      tela.removeEventListener('change', aoMudarALargura);
      lugar.removeEventListener('focusout', aoPerderOFoco);
    };
  }, [montada]);

  // Só com o menu aberto. Esc fecha e devolve o foco ao botão. A lista fica por cima da página: ela
  // fecha quando o foco vai para fora do menu, para não esconder quem o recebeu (WCAG 2.4.11), e
  // com um toque fora dela.
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setEscolha(false);
      botao.current?.focus();
    };
    const fecharSeForFora = ({ target }: Event) => {
      if (!menu.current?.contains(target as Node)) setEscolha(false);
    };
    document.addEventListener('keydown', aoTeclar);
    document.addEventListener('focusin', fecharSeForFora);
    document.addEventListener('pointerdown', fecharSeForFora);
    return () => {
      document.removeEventListener('keydown', aoTeclar);
      document.removeEventListener('focusin', fecharSeForFora);
      document.removeEventListener('pointerdown', fecharSeForFora);
    };
  }, [aberto]);

  const fecharOMenu = () => setEscolha(false);
  // O navegador leva a rolagem e o foco ao h2 da seção, que tem tabindex="-1".
  const itens = (metade: readonly ItemDoMenu[]) =>
    metade.map(({ ancora, texto }) => (
      <li key={ancora}>
        <a className="menu-link" href={ancora} onClick={fecharOMenu}>
          {texto}
        </a>
      </li>
    ));

  // O data-estado só existe com a ilha montada: é por ele que o Menu.css sabe que há um botão.
  const estado = aberto ? 'aberto' : 'fechado';
  return (
    <nav ref={menu} className="menu" aria-label={rotulo} data-estado={montada ? estado : undefined}>
      {montada ? (
        <button
          ref={botao}
          type="button"
          className="menu-botao"
          aria-expanded={aberto}
          aria-controls={LISTA}
          onClick={() => setEscolha(!aberto)}
        >
          {aberto ? fechar : abrir}
        </button>
      ) : (
        <a className="menu-botao" href={`#${LISTA}`}>
          {abrir}
        </a>
      )}
      <ul id={LISTA} className="menu-lista">
        {itens(antes)}
        <li className="menu-marca marca" aria-hidden="true">
          {marca}
        </li>
        {itens(depois)}
        <li className="menu-contato">
          <a className="menu-link disco-de-seta" href="#contato" onClick={fecharOMenu}>
            {contato}
          </a>
        </li>
      </ul>
    </nav>
  );
}
