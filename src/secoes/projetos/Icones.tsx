// Os desenhos pequenos dos projetos: o do estado, o do aviso, o da linha da IA e a seta do botão.
// Todos são enfeite, fora do leitor de tela: a palavra ao lado diz o mesmo.
import type { ReactNode } from 'react';
import type { Projeto } from '../../conteudo/esquemas';

function Icone({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <svg className={`projetos-icone ${className}`.trim()} viewBox="0 0 16 16" aria-hidden="true">
      {children}
    </svg>
  );
}

// Estratégia como mapa: o capacete, a marca de conferido e a caixa de arquivo.
const DO_ESTADO: Readonly<Record<Projeto['estado'], ReactNode>> = {
  'em-construcao': (
    <>
      <circle cx="8" cy="8.5" r="6" />
      <path className="projetos-ouro" d="M2 8.5a6 6 0 0 1 12 0Z" />
      <path d="M1 8.5h14" />
    </>
  ),
  concluido: (
    <>
      <circle className="projetos-ok" cx="8" cy="8" r="7" />
      <path className="projetos-marca" d="m5 8 2.2 2.2L11 6" />
    </>
  ),
  arquivado: (
    <>
      <path className="projetos-papel" d="M2.5 6.5V14h11V6.5" />
      <path className="projetos-papel" d="M1 2.5h14v4H1Z" />
      <path d="M6 9.5h4" />
    </>
  ),
};

export function IconeDoEstado({ estado }: { estado: Projeto['estado'] }) {
  return <Icone>{DO_ESTADO[estado]}</Icone>;
}

export function IconeDoAviso() {
  return (
    <Icone className="projetos-icone-do-aviso">
      <circle cx="8" cy="8" r="6.5" />
      <path d="M12.5 3.5 3.5 12.5" />
    </Icone>
  );
}

export function IconeDaIa() {
  return (
    <Icone>
      <path className="projetos-sinal" d="M8 1.5 14.5 8 8 14.5 1.5 8Z" />
    </Icone>
  );
}

export function Seta() {
  return (
    <Icone className="projetos-seta">
      <path d="M2 5h12L8 12Z" />
    </Icone>
  );
}
