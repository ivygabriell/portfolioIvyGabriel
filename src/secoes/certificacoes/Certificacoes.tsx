// A seção de certificações (R-19): o emissor, o total de horas e uma fita por grupo de temas.
import { TEXTOS } from '../../idiomas/textos';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { porEmissor } from './emissores';
import { Fitas } from './Fitas';

export function Certificacoes({ idioma, conteudo }: PropriedadesDaSecao) {
  const emissores = porEmissor(conteudo.certificacoes, idioma).map(
    ({ emissor, horas, grupos }) => ({
      linha: horas === undefined ? emissor : `${emissor} · ${TEXTOS[idioma].sobre.horas(horas)}`,
      grupos,
    }),
  );
  // Com um emissor só, a linha dele é a frase ao lado do título, como no desenho.
  const unico = emissores.length === 1 ? emissores[0] : undefined;

  return (
    <Secao id="certificacoes" idioma={idioma} frase={unico?.linha}>
      <Fitas emissores={unico ? [{ grupos: unico.grupos }] : emissores} />
    </Secao>
  );
}
