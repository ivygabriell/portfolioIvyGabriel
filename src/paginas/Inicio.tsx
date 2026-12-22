// O início de um idioma: o cabeçalho com o menu, o topo, o lugar de cada seção, com a mesma
// âncora nos dois idiomas (R-02), e o rodapé. O conteúdo das seções entra nas tarefas delas.
import type { Conteudo } from '../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma, Secao } from '../idiomas/tipos';
import { secoesExistentes } from '../secoes/existentes';
import { Habilidades } from '../secoes/habilidades/Habilidades';
import { Cabecalho } from './Cabecalho';
import { IDIOMAS } from './Idiomas';
import { LugarDoMenu } from './LugarDoMenu';
import { Rodape } from './Rodape';

type ConteudoDaSecao = (props: { idioma: Idioma; conteudo: Conteudo }) => React.JSX.Element;

/**
 * O conteúdo de cada seção, que entra depois do h2 (Estratégia como mapa): uma seção nova entra
 * com uma linha. A seção sem componente fica só com o título.
 */
const CONTEUDO_DA_SECAO: Readonly<Partial<Record<Secao, ConteudoDaSecao>>> = {
  habilidades: Habilidades,
};

export function Inicio({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const textos = TEXTOS[idioma];
  const { topo, contato } = conteudo.site;
  const secoes = secoesExistentes(conteudo);
  return (
    <>
      <Cabecalho idioma={idioma} idiomas={IDIOMAS}>
        <LugarDoMenu idioma={idioma} secoes={secoes} />
      </Cabecalho>
      <main className="inicio">
        {/* O trilho da direita, que desce até a estação do rodapé (Estacao.tsx). */}
        <div className="inicio-trilho" aria-hidden="true" data-trilho />
        <div className="inicio-topo">
          <h1 id="topo" tabIndex={-1}>
            {topo.nome}
          </h1>
          <p className="inicio-titulo" lang={langDoTexto(topo.titulo)}>
            {topo.titulo[idioma]}
          </p>
          <p>
            {topo.nivel[idioma]} · {topo.modalidade[idioma]}
          </p>
          <p>{topo.frase[idioma]}</p>
          <p>{topo.foco[idioma]}</p>
        </div>
        {secoes.map((secao) => {
          const ConteudoDaSecao = CONTEUDO_DA_SECAO[secao];
          return (
            <section key={secao} className="inicio-secao" aria-labelledby={secao}>
              {/* A âncora é o h2: o navegador leva até ele a rolagem e o foco. */}
              <h2 id={secao} tabIndex={-1}>
                {textos.secoes[secao]}
              </h2>
              {ConteudoDaSecao && <ConteudoDaSecao idioma={idioma} conteudo={conteudo} />}
            </section>
          );
        })}
      </main>
      <Rodape idioma={idioma} topo={topo} contato={contato} />
    </>
  );
}
