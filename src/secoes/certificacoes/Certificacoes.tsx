// A seção de certificações (R-19), por emissor.
import { useId } from 'react';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { porEmissor, type Emissor, type Grupo } from './emissores';

/** Um grupo de temas. O nome dele é o rótulo da lista (aria-labelledby), e não um título. */
function GrupoDeTemas({ grupo }: { grupo: Grupo }) {
  const nome = useId();
  return (
    <div>
      <p id={nome}>{grupo.nome}</p>
      <ul aria-labelledby={nome}>
        {grupo.temas.map((tema) => (
          <li key={tema}>{tema}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * As certificações de um emissor: a linha com o nome e as horas, e os grupos de temas. A linha dá
 * nome ao conjunto, para quem ouve saber de quem é cada grupo quando há dois emissores.
 */
function CertificacoesDoEmissor({ idioma, emissor }: { idioma: Idioma; emissor: Emissor }) {
  const linha = useId();
  const textos = TEXTOS[idioma].sobre;
  return (
    <div className="certificacoes-emissor" role="group" aria-labelledby={linha}>
      <p id={linha} className="certificacoes-linha-do-emissor">
        {emissor.emissor}
        {emissor.horas !== undefined && ` · ${textos.horas(emissor.horas)}`}
      </p>
      {emissor.grupos.map((grupo) => (
        <GrupoDeTemas key={grupo.nome} grupo={grupo} />
      ))}
    </div>
  );
}

export function Certificacoes({ idioma, conteudo }: PropriedadesDaSecao) {
  return (
    <Secao id="certificacoes" idioma={idioma}>
      <div className="certificacoes inicio-simples">
        {porEmissor(conteudo.certificacoes, idioma).map((emissor) => (
          <CertificacoesDoEmissor key={emissor.emissor} idioma={idioma} emissor={emissor} />
        ))}
      </div>
    </Secao>
  );
}
