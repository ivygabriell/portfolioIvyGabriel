// A estação do rodapé (design-system.md, 5A), parada: é o estado registrado para sem
// JavaScript e com movimento reduzido. O movimento é da issue #131. Tudo aqui é enfeite.
import { Bot, type NomeDoBot } from './Bot';

const FILA: readonly NomeDoBot[] = ['revisao', 'builder', 'designer', 'lead'];

export function Estacao({ ateLogo }: { ateLogo: string }) {
  return (
    <div className="estacao" aria-hidden="true">
      <div className="estacao-linha" data-trilho />
      <div className="estacao-plataforma">
        <ParaChoque />
        {FILA.map((nome) => (
          <Bot key={nome} nome={nome} className="estacao-bot" />
        ))}
        <span className="estacao-balao">{ateLogo}</span>
      </div>
      <Vagoneta />
    </div>
  );
}

function ParaChoque() {
  return (
    <svg className="estacao-para-choque" viewBox="0 -60 76 148">
      <rect className="estacao-para-choque-corpo" x="12" y="0" width="41" height="78" />
      <path
        className="estacao-para-choque-tinta"
        d="M12 18 53 4V15L12 29ZM12 42 53 28V39L12 53ZM12 66 53 52V63L12 77ZM53 24H66a4 4 0 0 1 4 4V48a4 4 0 0 1-4 4H53ZM0 78H76V88H0Z"
      />
    </svg>
  );
}

function Vagoneta() {
  return (
    <svg className="estacao-vagoneta" viewBox="0 0 76 40">
      <rect className="estacao-vagoneta-corpo" x="1" y="1" width="74" height="28" rx="3" />
      <circle className="estacao-vagoneta-roda" cx="16" cy="31" r="7" />
      <circle className="estacao-vagoneta-roda" cx="60" cy="31" r="7" />
    </svg>
  );
}
