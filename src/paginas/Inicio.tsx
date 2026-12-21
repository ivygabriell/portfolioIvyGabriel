// O início de um idioma, sem o visual final: o cabeçalho com o idioma, o topo com o
// conteúdo e o lugar de cada seção, com a mesma âncora nos dois idiomas (R-02). As seções
// ganham o conteúdo nas tarefas delas.
import type { Site } from '../conteudo/esquemas';
import { INICIO, OUTRO, TEXTOS } from '../idiomas/textos';
import { SECOES, type Idioma } from '../idiomas/tipos';
import { LugarDaIlhaDeProva } from './LugarDaIlhaDeProva';
import { LinkDoIdioma } from './LinkDoIdioma';

export function Inicio({ idioma, topo }: { idioma: Idioma; topo: Site['topo'] }) {
  const textos = TEXTOS[idioma];
  return (
    <>
      <header>
        <p>
          <a href={INICIO[idioma]}>{topo.nome}</a>
        </p>
        <LinkDoIdioma para={OUTRO[idioma]} rotulo={textos.idioma.rotulo} />
      </header>
      <main>
        <h1 id="topo" tabIndex={-1}>
          {topo.nome}
        </h1>
        <p>{topo.titulo[idioma]}</p>
        <p>
          {topo.nivel[idioma]} · {topo.modalidade[idioma]}
        </p>
        <p>{topo.frase[idioma]}</p>
        <p>{topo.foco[idioma]}</p>
        <LugarDaIlhaDeProva />
        {SECOES.map((secao) => (
          <section key={secao} id={secao} aria-labelledby={`${secao}-titulo`}>
            <h2 id={`${secao}-titulo`}>{textos.secoes[secao]}</h2>
          </section>
        ))}
      </main>
      <footer>
        <LinkDoIdioma para={OUTRO[idioma]} rotulo={textos.idioma.rotulo} />
      </footer>
    </>
  );
}
