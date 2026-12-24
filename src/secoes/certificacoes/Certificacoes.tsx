// A seção de certificações (R-19), por emissor.
import { useId } from 'react';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { porEmissor, type Emissor } from './emissores';

/**
 * As certificações de um emissor. A linha com o nome e as horas é o rótulo da lista, e não um
 * título: ela nomeia os temas (aria-labelledby), e a seção não ganha um nível só para um dado.
 */
function CertificacoesDoEmissor({ idioma, emissor }: { idioma: Idioma; emissor: Emissor }) {
  const textos = TEXTOS[idioma].sobre;
  const linha = useId();
  return (
    <div className="certificacoes-emissor">
      <p id={linha} className="certificacoes-linha-do-emissor">
        {emissor.emissor}
        {emissor.horas !== undefined && ` · ${textos.horas(emissor.horas)}`}
      </p>
      <ul aria-labelledby={linha}>
        {emissor.temas.map((tema) => (
          <li key={tema}>{tema}</li>
        ))}
      </ul>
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
