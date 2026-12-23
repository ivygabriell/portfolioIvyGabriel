// O topo do início (R-01), como nas telas tela-*-1-topo-e-projetos.png e tela-dobra-en-*.png:
// o nome gigante com o avatar, o título, o nível e a modalidade, a frase com o foco, o
// currículo e o contato (R-12), os atalhos do GitHub e do LinkedIn, o Lead parado e a peça
// Tela ligada ao trilho. Não tem ilha: o movimento é só CSS (design-system.md, "Movimento").
import { Fragment } from 'react';
import type { Curriculo } from '../../conteudo/curriculo';
import type { Site } from '../../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Bot } from '../../paginas/Bot';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { PecaTela } from '../../pecas/PecaTela';
import { Avatar } from './Avatar';
import { escalaDoNome, linhasDoNome } from './escala';

interface Propriedades {
  idioma: Idioma;
  topo: Site['topo'];
  contato: Site['contato'];
  /** O PDF do currículo no idioma. Sem ele, o botão some (R-12). */
  curriculo?: Curriculo;
}

/** Cada letra numa caixa, para subir sozinha; os espaços ficam como texto entre elas. */
function Letras({ texto }: { texto: string }) {
  return texto.split(' ').map((palavra, indice) => (
    <Fragment key={indice}>
      {indice > 0 && ' '}
      {[...palavra].map((letra, posicao) => (
        <span key={posicao} className="topo-letra">
          {letra}
        </span>
      ))}
    </Fragment>
  ));
}

/**
 * A frase do topo. O foco que aparece nela ganha o destaque ali mesmo, na primeira vez; o que
 * não aparece vai numa linha curta depois, como a do rodapé ("foco em ...").
 */
function FraseEFoco({ frase, foco, focoEm }: { frase: string; foco: string; focoEm: string }) {
  const destaque = <strong className="topo-foco">{foco}</strong>;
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
  const { celular, desktop } = escalaDoNome(topo.nome);
  const [primeira, resto] = linhasDoNome(topo.nome);
  const links = [
    ['GitHub', contato.github],
    ['LinkedIn', contato.linkedin],
  ].filter((link): link is [string, string] => Boolean(link[1]));

  return (
    <div className={`topo topo-escala-celular-${celular} topo-escala-desktop-${desktop}`}>
      <div className="topo-avatar" aria-hidden="true">
        <Avatar marcador={textos.topo.avatarADefinir} />
      </div>
      {/* A ligação tracejada do avatar à peça Tela, com o Lead parado sobre ela. */}
      <div className="topo-ligacao" aria-hidden="true">
        <Bot nome="lead" className="topo-lead" />
      </div>
      {/* O nome acessível é o nome inteiro: as letras separadas são só para o movimento. */}
      <h1 id="topo" tabIndex={-1} aria-label={topo.nome} className="topo-nome">
        <span className="topo-linha">
          <Letras texto={primeira} />
        </span>
        {resto && (
          <>
            {' '}
            <span className="topo-linha">
              <Letras texto={resto} />
            </span>
          </>
        )}
        {/* A porta de sinal depois da última letra, com a linha até o trilho. */}
        <span className="topo-porta" aria-hidden="true" />
      </h1>
      <div className="topo-texto">
        <p className="topo-titulo" lang={langDoTexto(topo.titulo)}>
          {topo.titulo[idioma]}
        </p>
        <p className="topo-nivel">
          {topo.nivel[idioma]} · {topo.modalidade[idioma]}
        </p>
        <FraseEFoco
          frase={topo.frase[idioma]}
          foco={topo.foco[idioma]}
          focoEm={textos.rodape.focoEm}
        />
      </div>
      <div className="topo-atalhos">
        <div className="topo-acoes">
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
        <div className="topo-fora">
          {links.length > 0 && (
            <ul className="topo-links">
              {links.map(([nome, href]) => (
                <li key={nome}>
                  <a className="link link-externo" href={href}>
                    {nome}
                  </a>
                </li>
              ))}
            </ul>
          )}
          <div className="topo-peca">
            <PecaTela pequenaAte={1023} nome={{ id: 'topo-peca-tela', texto: textos.pecas.tela }} />
          </div>
        </div>
      </div>
    </div>
  );
}
