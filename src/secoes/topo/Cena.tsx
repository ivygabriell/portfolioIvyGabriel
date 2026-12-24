// A parte do topo que se mexe: o nome com a lente, o retrato com os três bots em volta, o bot que
// anda no nome e o prompt. O build a escreve parada e completa; no navegador, Topo.ilha.tsx a monta.
import { Bot } from '../../bots/Bot';
import { partesDoNome } from '../../paginas/Marca';

export interface PropriedadesDaCena {
  nome: string;
  titulo: string;
  /** Sem ele no conteúdo, a linha some. */
  prompt?: string;
  /** O que o lugar do retrato diz enquanto a foto não existe. */
  avatar: string;
}

// A letra de cada linha encolhe quando o nome não cabe. O CSS não conta letras: recebe quantas
// precisam caber, a menor destas que serve.
const CABEM = [3, 5, 7, 9, 12];
const cabem = (linha: string) => CABEM.find((letras) => linha.length <= letras) ?? 15;

/** O nome em letras soltas, uma linha para o primeiro nome e outra para o resto. */
function LetrasDoNome({ nome, className }: { nome: string; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {partesDoNome(nome)
        .filter(Boolean)
        .map((linha, i) => (
          <span key={i} className={`topo-linha topo-linha-${i + 1}`} data-cabem={cabem(linha)}>
            {[...linha].map((letra, j) => (
              <span key={j} className="topo-letra">
                {letra === ' ' ? '\u00a0' : letra}
              </span>
            ))}
          </span>
        ))}
    </span>
  );
}

export function Cena({ nome, prompt, avatar }: PropriedadesDaCena) {
  return (
    <div className="topo-cena">
      <div className="topo-nome">
        {/* O nome que se lê; o que se vê são as letras soltas, por cima do mesmo lugar. */}
        <h1 id="topo" className="topo-titulo-lido" tabIndex={-1}>
          <span className="so-leitor">{nome}</span>
        </h1>
        <LetrasDoNome nome={nome} className="topo-cheio" />
        {/* A mesma palavra, só no contorno: aparece dentro do círculo da lente. */}
        <LetrasDoNome nome={nome} className="topo-vazado" />
        <span className="topo-lente" aria-hidden="true" />
      </div>
      <div className="topo-volta" aria-hidden="true">
        <div className="topo-retrato">
          <div className="topo-avatar">
            <span>{avatar}</span>
          </div>
        </div>
        <div className="topo-bot topo-bot-designer">
          <Bot cor="designer" tamanho="topo" />
        </div>
        <div className="topo-bot topo-bot-builder">
          <Bot cor="builder" tamanho="topo" />
        </div>
        <div className="topo-bot topo-bot-revisao">
          <Bot cor="revisao" tamanho="topo" />
        </div>
      </div>
      <div className="topo-bot topo-bot-lead" aria-hidden="true">
        <Bot cor="lead" tamanho="topo-ivy" />
      </div>
      {prompt && (
        <p className="topo-prompt">
          <span className="so-leitor">{prompt}</span>
          <span aria-hidden="true">
            <span className="topo-sinal">&gt;</span> <span className="topo-digitado">{prompt}</span>
            <span className="topo-cursor" />
          </span>
        </p>
      )}
    </div>
  );
}
