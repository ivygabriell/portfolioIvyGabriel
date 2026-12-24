// As fitas das certificações (R-19): uma por grupo, com os temas em texto e o bot que a desenrola.
// Saem do build abertas e completas.
import { Bot, type CorDoBot } from '../../bots/Bot';
import type { Grupo } from './emissores';

/** Um emissor na página. A linha dele só vem aqui quando não está ao lado do título da seção. */
export interface FitasDoEmissor {
  readonly linha?: string;
  readonly grupos: readonly Grupo[];
}

/** As cores do desenho, na ordem. A quinta fita recomeça da primeira. */
const CORES: readonly CorDoBot[] = ['topo', 'builder', 'designer', 'revisao'];

/**
 * A classe de cor do bot (Bot.css) vale para a fita inteira: o fundo é o corpo dele, e o texto tem a
 * cor dos olhos, que já se lê sobre ele. O nome do grupo é o rótulo da lista, e não um título.
 */
function Fita({ grupo, numero }: { grupo: Grupo; numero: number }) {
  const nome = `certificacoes-grupo-${numero}`;
  const cor = CORES[numero % CORES.length] ?? 'topo';
  return (
    <div className={`certificacoes-fita bot-cor-${cor}`}>
      <div className="certificacoes-tira">
        <p id={nome} className="certificacoes-grupo">
          {grupo.nome}
        </p>
        <ul className="certificacoes-temas" aria-labelledby={nome}>
          {grupo.temas.map((tema) => (
            <li key={tema}>{tema}</li>
          ))}
        </ul>
      </div>
      <div className="certificacoes-bot">
        <Bot cor={cor} tamanho="certificacoes" />
      </div>
    </div>
  );
}

export function Fitas({ emissores }: { emissores: readonly FitasDoEmissor[] }) {
  return (
    <div className="certificacoes">
      {emissores.map(({ linha, grupos }, i) => {
        // A conta das fitas segue de um emissor para o outro: as cores não se repetem lado a lado.
        const antes = emissores.slice(0, i).flatMap((emissor) => emissor.grupos).length;
        const nome = `certificacoes-emissor-${i}`;
        return (
          // Com dois emissores, a linha dá nome ao conjunto: quem ouve sabe de quem é cada fita.
          <div
            key={nome}
            className="certificacoes-emissor"
            role={linha && 'group'}
            aria-labelledby={linha && nome}
          >
            {linha && (
              <p id={nome} className="certificacoes-linha-do-emissor">
                {linha}
              </p>
            )}
            {grupos.map((grupo, j) => (
              <Fita key={grupo.nome} grupo={grupo} numero={antes + j} />
            ))}
          </div>
        );
      })}
    </div>
  );
}
