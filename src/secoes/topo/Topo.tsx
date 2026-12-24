// O topo do início (R-01): o nome gigante com o retrato e os bots (Cena.tsx), o nível, o título com
// a frase, o currículo (R-12) e os atalhos do LinkedIn e do GitHub. A modalidade e o contato ficam
// no cabeçalho.
import type { Curriculo } from '../../conteudo/curriculo';
import type { Site } from '../../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { Cena, type PropriedadesDaCena } from './Cena';

/** O topo do conteúdo, com os dois campos que chegam com a #191. Sem eles, as linhas somem. */
export type ConteudoDoTopo = Site['topo'] & {
  tecnologias?: string[];
  prompt?: Record<Idioma, string>;
};

interface Propriedades {
  idioma: Idioma;
  topo: ConteudoDoTopo;
  contato: Site['contato'];
  /** O PDF do currículo no idioma. Sem ele, o botão some (R-12). */
  curriculo?: Curriculo;
}

export function Topo({ idioma, topo, contato, curriculo }: Propriedades) {
  const textos = TEXTOS[idioma];
  const [titulo, frase, foco] = [topo.titulo[idioma], topo.frase[idioma], topo.foco[idioma]];
  const links = [
    ['LinkedIn', contato.linkedin],
    ['GitHub', contato.github],
  ].filter((link): link is [string, string] => Boolean(link[1]));
  const cena: PropriedadesDaCena = {
    nome: topo.nome,
    titulo,
    prompt: topo.prompt?.[idioma],
    avatar: textos.topo.avatar,
  };

  return (
    <div className="topo">
      <LugarDaIlha secao="topo" propriedades={cena}>
        <Cena nome={cena.nome} titulo={cena.titulo} prompt={cena.prompt} avatar={cena.avatar} />
      </LugarDaIlha>
      <div className="topo-apresentacao">
        <p className="topo-nivel rotulo">
          {topo.nivel[idioma]}
          {topo.tecnologias?.map((tecnologia) => (
            <span key={tecnologia}>
              {' '}
              <span className="topo-barra" aria-hidden="true">
                /
              </span>{' '}
              {tecnologia}
            </span>
          ))}
        </p>
        <p className="topo-frase">
          <span className="topo-titulo" lang={langDoTexto(topo.titulo)}>
            {titulo}
          </span>{' '}
          {frase}
        </p>
        {!frase.includes(foco) && (
          <p className="topo-foco">
            {textos.rodape.focoEm} {foco}
          </p>
        )}
        {curriculo && (
          <LinkDoCurriculo
            curriculo={curriculo}
            texto={textos.topo.curriculo}
            className="botao botao-principal topo-curriculo"
          />
        )}
        {links.length > 0 && (
          <ul className="topo-links">
            {links.map(([nome, href]) => (
              <li key={nome}>
                <a className="topo-link" href={href}>
                  {nome}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
