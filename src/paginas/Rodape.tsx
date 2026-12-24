// O rodapé (R-06): o nome e o título, o contato rápido, o idioma (R-02) e a volta ao topo, com o bot
// dentro do link. O link é uma âncora comum e funciona sem JavaScript.
import { Bot } from '../bots/Bot';
import type { Site } from '../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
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
      <div className="rodape-pessoa">
        <p className="rodape-nome">{topo.nome}</p>
        <p className="rodape-titulo" lang={langDoTexto(topo.titulo)}>
          {topo.titulo[idioma]}
        </p>
        <ul className="rodape-contato" aria-label={textos.secoes.contato}>
          <li>
            <a className="rodape-link" href={`mailto:${contato.email}`}>
              {textos.rodape.email}
            </a>
          </li>
          <LinkDeFora href={contato.linkedin} nome="LinkedIn" />
          <LinkDeFora href={contato.github} nome="GitHub" />
        </ul>
        <div className="rodape-idioma">
          <ul className="idiomas" aria-label={textos.idioma.rotulo}>
            {IDIOMAS.map((para) => (
              <LinkDoIdioma key={para} para={para} atual={idioma} />
            ))}
          </ul>
        </div>
      </div>
      <a className="rodape-topo" href="#topo">
        <span className="rodape-pista">
          <span className="rodape-bot">
            <Bot cor="topo" tamanho="rodape" />
          </span>
        </span>
        <span className="rodape-voltar">{textos.rodape.voltarAoTopo}</span>
      </a>
    </footer>
  );
}

/** Um serviço fora do site: sem o endereço no conteúdo, só aquele link some (R-01). */
function LinkDeFora({ href, nome }: { href: string | undefined; nome: string }) {
  if (!href) return null;
  return (
    <li>
      <a className="rodape-link link-externo" href={href}>
        {nome}
      </a>
    </li>
  );
}
