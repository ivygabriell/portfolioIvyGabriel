// A seção do ecossistema (R-37): os projetos por onde um pagamento passa, na ordem do conteúdo, num
// mapa e em frases. A abertura diz que a ligação é planejada, enquanto o conteúdo marcar assim.
import { paradasDoEcossistema } from '../../conteudo/ecossistema';
import { TEXTOS } from '../../idiomas/textos';
import { coresDoProjeto } from '../projetos/ilustracoes/cores';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { Frases } from './Frases';
import { Mapa, type Parada } from './Mapa';
import { lugaresPara } from './tracos';

export function Ecossistema({ idioma, conteudo }: PropriedadesDaSecao) {
  const paradas = paradasDoEcossistema(conteudo).map(({ projeto, frase, metodo }): Parada => ({
    id: projeto.id,
    nome: projeto.titulo[idioma],
    frase: frase[idioma],
    metodo,
    cores: coresDoProjeto(projeto, conteudo.projetos),
    ilustracao: projeto.ilustracao,
  }));
  // O desenho tem lugar para dois ou três projetos no caminho. Com mais, a lista conta tudo.
  const temMapa = lugaresPara(paradas.filter(({ metodo }) => !metodo).length) !== undefined;
  const planejada = conteudo.site.ecossistema?.ligacao === 'planejada';

  return (
    <Secao
      id="ecossistema"
      idioma={idioma}
      className="ecossistema"
      frase={TEXTOS[idioma].ecossistema.abertura(paradas.length, planejada)}
    >
      {temMapa && <Mapa paradas={paradas} />}
      <Frases paradas={paradas} />
    </Secao>
  );
}
