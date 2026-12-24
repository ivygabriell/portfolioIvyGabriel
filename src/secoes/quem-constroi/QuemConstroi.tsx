// A seção de quem constrói (R-38): a mensagem, quem decide e os quatro bots, em lista. O desenho,
// com os bots, vem na tarefa da seção.
import { Secao, type PropriedadesDaSecao } from '../Secao';

export function QuemConstroi({ idioma, conteudo }: PropriedadesDaSecao) {
  const { mensagem, quemDecide, bots } = conteudo.site.quemConstroi;
  return (
    <Secao id="quem-constroi" idioma={idioma}>
      <div className="quem-constroi inicio-simples">
        <p>{mensagem[idioma]}</p>
        <p>{quemDecide[idioma]}</p>
        <ul>
          {[bots.lead, bots.designer, bots.builder, bots.revisao].map(({ nome, funcao }) => (
            <li key={nome.pt}>
              <h3>{nome[idioma]}</h3>
              <p>{funcao[idioma]}</p>
            </li>
          ))}
        </ul>
      </div>
    </Secao>
  );
}
