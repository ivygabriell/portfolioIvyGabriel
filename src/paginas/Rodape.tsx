// O rodapé "Fim da linha" (design-system.md, 5A): a estação, o nome, o contato rápido (R-06), o idioma
// (R-02) e a volta ao topo, que é uma âncora comum e funciona sem JavaScript.
import type { Site } from '../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { Estacao } from './Estacao';
import { IDIOMAS, LinkDoIdioma } from './Idiomas';

interface Propriedades {
  idioma: Idioma;
  topo: Site['topo'];
  contato: Site['contato'];
}

export function Rodape({ idioma, topo, contato }: Propriedades) {
  const textos = TEXTOS[idioma];
  return (
    <footer className="rodape">
      <div className="rodape-estacao">
        <Estacao ateLogo={textos.rodape.ateLogo} />
      </div>
      <div className="rodape-nome">
        <p className="rodape-pessoa">{topo.nome}</p>
        <p className="rodape-titulo">
          <span lang={langDoTexto(topo.titulo)}>{topo.titulo[idioma]}</span>
          {' · '}
          {textos.rodape.focoEm} {topo.foco[idioma]}
        </p>
      </div>
      <div className="rodape-contato">
        <p id="rodape-contato" className="rotulo rodape-rotulo">
          {textos.secoes.contato}
        </p>
        <ul className="rodape-links" aria-labelledby="rodape-contato">
          <li>
            <a className="link" href={`mailto:${contato.email}`}>
              {textos.rodape.email}
            </a>
          </li>
          <LinkDeFora href={contato.linkedin} nome="LinkedIn" />
          <LinkDeFora href={contato.github} nome="GitHub" />
        </ul>
      </div>
      <div className="rodape-idioma">
        <p id="rodape-idioma" className="rotulo rodape-rotulo">
          {textos.idioma.rotulo}
        </p>
        <ul className="idiomas idiomas-caixas" aria-labelledby="rodape-idioma">
          {IDIOMAS.map((para) => (
            <LinkDoIdioma key={para} para={para} atual={idioma} />
          ))}
        </ul>
      </div>
      <a className="botao rodape-topo" href="#topo">
        {textos.rodape.voltarAoTopo}
      </a>
    </footer>
  );
}

/** Um serviço fora do site: sem o endereço no conteúdo, só aquele link some (R-01). */
function LinkDeFora({ href, nome }: { href: string | undefined; nome: string }) {
  if (!href) return null;
  return (
    <li>
      <a className="link link-externo" href={href}>
        {nome}
      </a>
    </li>
  );
}
