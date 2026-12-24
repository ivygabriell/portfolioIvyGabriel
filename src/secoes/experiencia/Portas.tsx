// As portas da experiência (R-05): no build, todas abertas, lado a lado no desktop e uma sobre a outra
// no celular.
import { Bot, type CorDoBot } from '../../bots/Bot';

/** Um texto do conteúdo, com o idioma dele quando não é o da página (WCAG 3.1.2). */
interface Texto {
  readonly texto: string;
  readonly lang?: 'en';
}

export interface Porta {
  readonly id: string;
  readonly nome: Texto;
  readonly papel?: Texto;
  readonly vinculo?: string;
  readonly periodo?: string;
  readonly itens: readonly string[];
}

export interface PropriedadesDasPortas {
  readonly portas: readonly Porta[];
}

/** A porta e o bot em cima dela têm a mesma cor. Da quarta porta em diante, elas se repetem. */
const CORES = ['topo', 'builder', 'revisao'] as const satisfies readonly CorDoBot[];
const corDa = (indice: number) => CORES[indice % CORES.length] ?? CORES[0];

/** Até três portas cabem lado a lado; com mais, ficam uma sobre a outra também no desktop. */
const LADO_A_LADO = 3;

/** O nome com mais letras do que isso não cabe na porta: fica com metade do tamanho. */
const LETRAS_DO_NOME = 9;

/** O papel, o vínculo e o período, numa linha. O que falta some; sem nenhum, some a linha. */
function Cargo({ porta }: { porta: Porta }) {
  const { papel, vinculo, periodo } = porta;
  if (!papel && !periodo) return null;
  return (
    <p className="experiencia-cargo">
      {papel && (
        <span className="experiencia-papel">
          <b lang={papel.lang}>{papel.texto}</b>
          {vinculo && ` · ${vinculo}`}
        </span>
      )}
      {papel && periodo && ' '}
      {periodo && <span className="experiencia-periodo">{periodo}</span>}
    </p>
  );
}

export function Portas({ portas }: PropriedadesDasPortas) {
  const arranjo =
    portas.length <= LADO_A_LADO
      ? `experiencia-lado-a-lado experiencia-lado-a-lado-${portas.length}`
      : '';
  return (
    <div className={`experiencia-portas ${arranjo}`}>
      {portas.map((porta, indice) => (
        <article key={porta.id} className={`experiencia-porta experiencia-porta-${corDa(indice)}`}>
          <div className="experiencia-dentro">
            <h3
              className={
                porta.nome.texto.length > LETRAS_DO_NOME
                  ? 'experiencia-nome experiencia-nome-comprido'
                  : 'experiencia-nome'
              }
              lang={porta.nome.lang}
            >
              {porta.nome.texto}
            </h3>
            <Cargo porta={porta} />
            <ul className="experiencia-itens">
              {porta.itens.map((item) => (
                <li key={item} className="experiencia-item">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </article>
      ))}
      <div className="experiencia-bot" aria-hidden="true">
        <Bot cor={corDa(0)} tamanho="experiencia" />
      </div>
    </div>
  );
}
