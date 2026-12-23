// A seção de experiência (R-05), na variação 3A, Rolo de Logs: a peça Logs é a impressora, o papel
// sai do eixo ligado ao trilho (R-36), e cada trabalho é um registro dele. Aqui está o papel inteiro
// e parado, que é o estado sem JavaScript e com movimento reduzido.
import type { Conteudo, Experiencia as Registro } from '../../conteudo/esquemas';
import { FREELANCE, langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Bot } from '../../paginas/Bot';
import { Rolo } from '../../pecas/Rolo';

/** A Revisão, de pé no alto da impressora ou do eixo, ao lado do título (Inicio.tsx). */
export function BotDeExperiencia() {
  return (
    <div className="experiencia-bot" aria-hidden="true">
      <Bot nome="revisao" className="experiencia-bot-desenho" />
    </div>
  );
}

export function Experiencia({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const { experiencias } = conteudo;
  return (
    <div className="experiencia">
      <Impressora />
      <div className="experiencia-saida">
        <div className="experiencia-eixo" aria-hidden="true" />
        <div className="experiencia-papel">
          <ol className="experiencia-registros">
            {experiencias.map((registro, indice) => (
              <li key={registro.id} className="experiencia-registro">
                <Artigo
                  idioma={idioma}
                  registro={registro}
                  ultimo={indice === experiencias.length - 1}
                />
              </li>
            ))}
          </ol>
          <div className="experiencia-picote" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}

/**
 * A peça Logs em forma de impressora: o rolo, a fenda, o LED e o cabo até o eixo. O LED apagado diz
 * que está tudo impresso.
 */
function Impressora() {
  return (
    <div className="experiencia-impressora" aria-hidden="true" data-estado="ligada">
      <div className="experiencia-peca">
        <Rolo className="experiencia-rolo" />
        <span className="experiencia-rotulo">Logs</span>
      </div>
      <div className="experiencia-fenda" />
      <div className="experiencia-led" />
      <svg className="experiencia-cabo" viewBox="0 0 48 34" preserveAspectRatio="none">
        <path d="M0 32C20 22 18 2 48 2" />
      </svg>
    </div>
  );
}

interface PropriedadesDoArtigo {
  idioma: Idioma;
  registro: Registro;
  /** O último do papel leva o selo ✓. */
  ultimo: boolean;
}

/**
 * Um trabalho. O cargo vem primeiro no HTML, para quem ouve chegar por ele; na tela, o nível é a
 * primeira linha. O que o conteúdo não traz some com a caixa dele.
 */
function Artigo({ idioma, registro, ultimo }: PropriedadesDoArtigo) {
  const { id, papel, area, vinculo, empresa, descricao } = registro;
  const textos = TEXTOS[idioma].experiencia;
  const cargo = `experiencia-${id}`;
  return (
    <article className="experiencia-artigo" aria-labelledby={cargo}>
      <h3 id={cargo} lang={langDoTexto(papel)}>
        {papel[idioma]}
      </h3>
      <div className="experiencia-lado">
        <p className="rotulo experiencia-nivel" data-nivel={area}>
          <span className="experiencia-forma" aria-hidden="true" />
          {textos.niveis[area]}
        </p>
        <Periodo idioma={idioma} registro={registro} />
      </div>
      <div className="experiencia-texto">
        {(empresa || vinculo) && (
          <div className="experiencia-dados">
            {empresa && <p className="experiencia-empresa">{empresa.nome}</p>}
            {vinculo && (
              <p className="experiencia-vinculo">{vinculo === 'clt' ? textos.clt : FREELANCE}</p>
            )}
          </div>
        )}
        <p className="experiencia-descricao">{descricao[idioma]}</p>
      </div>
      {ultimo && <Selo />}
    </article>
  );
}

/** Sem o início, o período some; a marcada como atual, que não tem data, diz só isso. */
function Periodo({ idioma, registro }: { idioma: Idioma; registro: Registro }) {
  const { inicio, fim, atual } = registro;
  const textos = TEXTOS[idioma].experiencia;
  if (atual) return <p className="experiencia-periodo">{textos.atual}</p>;
  if (!inicio) return null;
  return (
    <p className="experiencia-periodo">
      <Mes idioma={idioma} mes={inicio} />
      {textos.depoisDoInicio(fim !== undefined)}
      {fim && <Mes idioma={idioma} mes={fim} />}
    </p>
  );
}

/** O mês por extenso, como "fevereiro de 2021"; o conteúdo traz AAAA-MM. */
function Mes({ idioma, mes }: { idioma: Idioma; mes: string }) {
  const formato = new Intl.DateTimeFormat(TEXTOS[idioma].lang, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return <time dateTime={mes}>{formato.format(new Date(`${mes}-01T00:00:00Z`))}</time>;
}

function Selo() {
  return (
    <svg className="experiencia-selo" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="23" />
      <path d="M18 25l4 6 8-14" />
    </svg>
  );
}
