// A parte do topo que se mexe: o nome com a lente, o retrato com os três bots em volta, o bot que
// anda no nome, o prompt e a abertura. O build a escreve parada e completa; no navegador,
// Topo.ilha.tsx a monta. Quem a move é o Topo.css e, no que ele não sabe fazer, movimentos.ts.
import { useRef } from 'react';
import { Bot } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { partesDoNome } from '../../paginas/Marca';
import { useAbertura, useDigitacao, useLente, usePulinhos, useTravessia } from './movimentos';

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
const CABEM = [3, 5, 7, 9, 12, 15, 20];
const cabem = (linha: string) => CABEM.find((letras) => linha.length <= letras) ?? 30;

// O acento junto da letra, para não virar uma letra a mais.
const linhasDo = (nome: string) => partesDoNome(nome.normalize('NFC')).filter(Boolean);

/** O nome em letras soltas, uma linha para o primeiro nome e outra para o resto. */
function LetrasDoNome({ nome, className }: { nome: string; className: string }) {
  return (
    <span className={className} aria-hidden="true">
      {linhasDo(nome).map((linha, i) => (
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

/** A linha de comando. É um componente à parte porque muda a cada letra escrita. */
function Prompt({ texto, anima }: { texto: string; anima: boolean }) {
  const frase = useRef<HTMLSpanElement>(null);
  const letras = useDigitacao(frase, texto, anima);
  return (
    <p className="topo-prompt">
      <span className="so-leitor">{texto}</span>
      <span className="topo-prompt-visto" aria-hidden="true" ref={frase}>
        <span className="topo-sinal">&gt;</span>{' '}
        <span className="topo-digitado">{texto.slice(0, letras)}</span>
        <span className="topo-cursor" />
        {/* O que falta escrever já ocupa o lugar: a frase não muda de linha no meio. */}
        {letras !== undefined && <span className="topo-falta">{texto.slice(letras)}</span>}
      </span>
    </p>
  );
}

export function Cena({ nome, titulo, prompt, avatar }: PropriedadesDaCena) {
  const cena = useRef<HTMLDivElement>(null);
  const anima = useMovimento(cena);
  useAbertura(cena);
  useOlhos(cena, anima);
  useLente(cena, anima);
  usePulinhos(cena, anima);
  useTravessia(cena, anima);

  return (
    <>
      <div className="topo-cena" ref={cena} data-anima={anima ? '' : undefined}>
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
        {prompt && <Prompt texto={prompt} anima={anima} />}
      </div>
      {/* A tela escura com o nome, que se abre em círculo. Sem movimento ou sem JavaScript, não há. */}
      <div className="topo-abertura" aria-hidden="true">
        <span className="topo-abertura-titulo rotulo">{titulo}</span>
        {linhasDo(nome).map((linha, i) => (
          <span key={i} className={`topo-abertura-${i + 1}`} data-cabem={cabem(linha)}>
            {linha}
          </span>
        ))}
      </div>
    </>
  );
}
