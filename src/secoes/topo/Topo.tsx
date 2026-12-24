// O topo do início (R-01): o nome, o título, o nível e a modalidade, a frase com o foco, o
// currículo e o contato (R-12) e os atalhos do GitHub e do LinkedIn. Não tem ilha.
import type { Curriculo } from '../../conteudo/curriculo';
import type { Site } from '../../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';

interface Propriedades {
  idioma: Idioma;
  topo: Site['topo'];
  contato: Site['contato'];
  /** O PDF do currículo no idioma. Sem ele, o botão some (R-12). */
  curriculo?: Curriculo;
}

/**
 * A frase do topo. O foco que aparece nela ganha o destaque ali mesmo, na primeira vez; o que
 * não aparece vai numa linha curta depois, como a do rodapé ("foco em ...").
 */
function FraseEFoco({ frase, foco, focoEm }: { frase: string; foco: string; focoEm: string }) {
  const destaque = <strong>{foco}</strong>;
  const onde = frase.indexOf(foco);
  if (onde < 0)
    return (
      <>
        <p className="topo-frase">{frase}</p>
        <p className="topo-foco-em">
          {focoEm} {destaque}
        </p>
      </>
    );
  return (
    <p className="topo-frase">
      {frase.slice(0, onde)}
      {destaque}
      {frase.slice(onde + foco.length)}
    </p>
  );
}

export function Topo({ idioma, topo, contato, curriculo }: Propriedades) {
  const textos = TEXTOS[idioma];
  const links = [
    ['GitHub', contato.github],
    ['LinkedIn', contato.linkedin],
  ].filter((link): link is [string, string] => Boolean(link[1]));

  return (
    <div className="topo secao inicio-simples">
      <h1 id="topo" tabIndex={-1}>
        {topo.nome}
      </h1>
      <p className="topo-titulo" lang={langDoTexto(topo.titulo)}>
        {topo.titulo[idioma]}
      </p>
      <p className="topo-nivel">
        {[topo.nivel[idioma], ...(topo.tecnologias ?? []), topo.modalidade[idioma]].join(' · ')}
      </p>
      {topo.prompt && <p className="topo-prompt">{topo.prompt[idioma]}</p>}
      <FraseEFoco
        frase={topo.frase[idioma]}
        foco={topo.foco[idioma]}
        focoEm={textos.rodape.focoEm}
      />
      <div className="topo-acoes inicio-fila">
        {curriculo && (
          <LinkDoCurriculo
            curriculo={curriculo}
            texto={textos.topo.curriculo}
            className="botao botao-principal topo-curriculo"
          />
        )}
        <a className={`botao${curriculo ? '' : ' botao-principal'} topo-contato`} href="#contato">
          {textos.secoes.contato}
        </a>
      </div>
      {links.length > 0 && (
        <ul className="topo-links inicio-fila">
          {links.map(([nome, href]) => (
            <li key={nome}>
              <a className="link link-externo" href={href}>
                {nome}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
