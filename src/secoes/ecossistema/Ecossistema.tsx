// A seção do ecossistema (R-37): os projetos por onde um pagamento passa, em lista, na ordem do
// conteúdo. O desenho, com a frase que diz se a ligação é planejada, vem na tarefa da seção.
import { paradasDoEcossistema } from '../../conteudo/ecossistema';
import { Secao, type PropriedadesDaSecao } from '../Secao';

export function Ecossistema({ idioma, conteudo }: PropriedadesDaSecao) {
  return (
    <Secao id="ecossistema" idioma={idioma}>
      <ol className="ecossistema inicio-simples">
        {paradasDoEcossistema(conteudo).map(({ projeto, frase }) => (
          <li key={projeto.id}>
            <h3>{projeto.titulo[idioma]}</h3>
            <p>{frase[idioma]}</p>
          </li>
        ))}
      </ol>
    </Secao>
  );
}
