// A ilha do menu (R-01). O HTML gerado já traz os links, que funcionam sem JavaScript; com a
// ilha montada, até 1023 px, eles ficam atrás de um botão. Padrão Disclosure do APG:
// https://www.w3.org/WAI/ARIA/apg/patterns/disclosure/
import { useEffect, useRef, useState, useSyncExternalStore, type FocusEvent } from 'react';

export interface PropriedadesDoMenu {
  /** O nome da navegação, para o leitor de tela. */
  readonly rotulo: string;
  readonly abrir: string;
  readonly fechar: string;
  readonly itens: readonly { readonly ancora: string; readonly texto: string }[];
}

const LISTA = 'menu-lista';

// Não há nada para acompanhar: o valor muda uma vez só, do HTML gerado para o navegador.
const semAssinatura = () => () => {};

export function Menu({ rotulo, abrir, fechar, itens }: PropriedadesDoMenu) {
  // No build e na hidratação vale o terceiro argumento (false); logo depois, o segundo.
  // https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering
  const montada = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const [aberto, setAberto] = useState(false);
  const botao = useRef<HTMLButtonElement>(null);

  // Só com o menu aberto: Esc fecha e devolve o foco ao botão.
  useEffect(() => {
    if (!aberto) return;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setAberto(false);
      botao.current?.focus();
    };
    document.addEventListener('keydown', aoTeclar);
    return () => document.removeEventListener('keydown', aoTeclar);
  }, [aberto]);

  // Aberta, a lista cobre a página: quando o foco vai para fora do menu, ela fecha, para não
  // esconder quem o recebeu (WCAG 2.4.11). Num toque sem destino, o relatedTarget é nulo.
  const aoSairOFoco = (evento: FocusEvent<HTMLElement>) => {
    const destino = evento.relatedTarget;
    if (destino && !evento.currentTarget.contains(destino)) setAberto(false);
  };

  const estado = aberto ? 'aberto' : 'fechado';
  return (
    <nav
      className="menu"
      aria-label={rotulo}
      data-estado={montada ? estado : undefined}
      onBlur={aoSairOFoco}
    >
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
      </ul>
    </nav>
  );
}
