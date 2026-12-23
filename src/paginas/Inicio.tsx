// O início de um idioma: o cabeçalho com o menu, o topo, o lugar de cada seção, com a mesma
// âncora nos dois idiomas (R-02), e o rodapé. O conteúdo das seções entra nas tarefas delas.
import type { Curriculo } from '../conteudo/curriculo';
import type { Conteudo } from '../conteudo/esquemas';
import { TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao } from '../idiomas/tipos';
import { Contato, PecaDeContato } from '../secoes/contato/Contato';
import { BotDeExperiencia, Experiencia } from '../secoes/experiencia/Experiencia';
import { secoesExistentes } from '../secoes/existentes';
import { Habilidades, PecasDeHabilidades } from '../secoes/habilidades/Habilidades';
import { fraseDosProjetos, PecasDeProjetos, Projetos } from '../secoes/projetos/Projetos';
import { PecasDoSobre, Sobre } from '../secoes/sobre/Sobre';
import { Topo } from '../secoes/topo/Topo';
import { Cabecalho } from './Cabecalho';
import { IDIOMAS } from './Idiomas';
import { LugarDoMenu } from './LugarDoMenu';
import { Rodape } from './Rodape';

interface PropriedadesDoInicio {
  idioma: Idioma;
  conteudo: Conteudo;
  /** O PDF do currículo no idioma. Sem ele, o botão some no topo, no menu e no contato (R-12). */
  curriculo?: Curriculo;
}

/** As partes de uma seção, além do h2; cada uma é opcional. */
interface PartesDaSecao {
  /** A frase curta embaixo do título, na abertura; sem o que dizer do conteúdo, ela some. */
  readonly frase?: (idioma: Idioma, conteudo: Conteudo) => string | undefined;
  /** As peças do sistema da seção, ou o bot dela, à direita do título na abertura. */
  readonly Pecas?: (props: { idioma: Idioma }) => React.JSX.Element;
  /** O conteúdo, depois da abertura. */
  readonly Corpo?: (props: PropriedadesDoInicio) => React.JSX.Element;
}

/**
 * As partes de cada seção (Estratégia como mapa): uma seção nova entra com uma linha. A seção sem
 * partes fica só com o título.
 */
const PARTES_DA_SECAO: Readonly<Partial<Record<Secao, PartesDaSecao>>> = {
  projetos: { frase: fraseDosProjetos, Pecas: PecasDeProjetos, Corpo: Projetos },
  habilidades: {
    frase: (idioma) => TEXTOS[idioma].habilidades.abertura,
    Pecas: PecasDeHabilidades,
    Corpo: Habilidades,
  },
  experiencia: {
    frase: (idioma) => TEXTOS[idioma].experiencia.abertura,
    Pecas: BotDeExperiencia,
    Corpo: Experiencia,
  },
  'sobre-mim': { Pecas: PecasDoSobre, Corpo: Sobre },
  contato: {
    frase: (idioma) => TEXTOS[idioma].contato.abertura,
    Pecas: PecaDeContato,
    Corpo: Contato,
  },
};

export function Inicio({ idioma, conteudo, curriculo }: PropriedadesDoInicio) {
  const textos = TEXTOS[idioma];
  const { topo, contato } = conteudo.site;
  const secoes = secoesExistentes(conteudo);
  return (
    <>
      <Cabecalho idioma={idioma} idiomas={IDIOMAS}>
        <LugarDoMenu idioma={idioma} secoes={secoes} curriculo={curriculo} />
      </Cabecalho>
      <main className="inicio">
        {/* O trilho da direita, que desce até a estação do rodapé (Estacao.tsx). */}
        <div className="inicio-trilho" aria-hidden="true" data-trilho />
        <Topo idioma={idioma} topo={topo} contato={contato} curriculo={curriculo} />
        {secoes.map((secao) => {
          const { frase, Pecas, Corpo } = PARTES_DA_SECAO[secao] ?? {};
          const textoDaFrase = frase?.(idioma, conteudo);
          // A âncora é o h2: o navegador leva até ele a rolagem e o foco. Ele vem primeiro no
          // HTML, também quando a seção tem abertura.
          const titulo = (
            <h2 id={secao} tabIndex={-1}>
              {textos.secoes[secao]}
            </h2>
          );
          return (
            <section key={secao} className="inicio-secao" aria-labelledby={secao}>
              {textoDaFrase || Pecas ? (
                <div className="inicio-abertura">
                  <div className="inicio-abertura-texto">
                    {titulo}
                    {textoDaFrase && <p className="inicio-frase">{textoDaFrase}</p>}
                  </div>
                  {Pecas && <Pecas idioma={idioma} />}
                </div>
              ) : (
                titulo
              )}
              {Corpo && <Corpo idioma={idioma} conteudo={conteudo} curriculo={curriculo} />}
            </section>
          );
        })}
      </main>
      <Rodape idioma={idioma} topo={topo} contato={contato} />
    </>
  );
}
