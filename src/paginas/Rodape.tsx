// O rodapé (R-06): o nome e o título, o contato rápido, o idioma (R-02) e a volta ao topo. Tudo
// funciona sem JavaScript; só o movimento do bot de "Voltar ao topo" é uma ilha.
import type { Site } from '../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { LugarDaIlha } from '../ilhas/LugarDaIlha';
import { VoltarAoTopo } from '../secoes/rodape/VoltarAoTopo';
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
      <LugarDaIlha secao="rodape" propriedades={{ texto: textos.rodape.voltarAoTopo }}>
        <VoltarAoTopo texto={textos.rodape.voltarAoTopo} />
      </LugarDaIlha>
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
