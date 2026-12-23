// A seção de habilidades (R-11), na variação 2A, Bancada de módulos: cada categoria é um módulo,
// com ícone, nome e contagem, e os itens em pílulas de texto parado. A categoria marcada com
// rede vira o módulo escuro, com os itens ligados por uma linha. As peças CI e Contêiner abrem a
// seção, ligadas ao trilho (R-36). Tudo sai montado no HTML: o movimento é de outra tarefa.
import type { Conteudo } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { CI } from '../../pecas/CI';
import { Conteiner } from '../../pecas/Conteiner';
import { lugarDe, montarBancada, palavrasDoLugar } from './bancada';
import { Icone } from './Icone';

/** As peças CI e Contêiner, que abrem a seção ao lado do título (Inicio.tsx), ligadas ao trilho. */
export function PecasDeHabilidades({ idioma }: { idioma: Idioma }) {
  return (
    <div className="habilidades-pecas">
      <CI idioma={idioma} />
      <Conteiner idioma={idioma} />
    </div>
  );
}

export function Habilidades({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const textos = TEXTOS[idioma].habilidades;
  // A categoria sem itens some (R-11). As habilidades já vêm na ordem da página (validar.ts).
  const modulos = conteudo.site.habilidades.categorias
    .map((categoria) => ({
      categoria,
      itens: conteudo.habilidades.filter((item) => item.categoria === categoria.id),
    }))
    .filter(({ itens }) => itens.length > 0);
  const lugares = montarBancada(modulos.map(({ categoria }) => ({ rede: !!categoria.rede }))).map(
    palavrasDoLugar,
  );

  return (
    <div className="habilidades">
      <div className="habilidades-bancada">
        {modulos.map(({ categoria, itens }, indice) => {
          const palavras = lugarDe(lugares, indice);
          return (
            <section
              key={categoria.id}
              className="habilidades-modulo"
              data-rede={categoria.rede ? '' : undefined}
              data-duas={palavras.duas}
              data-tres={palavras.tres}
            >
              <div className="habilidades-cabeca">
                <span className="habilidades-icone" aria-hidden="true">
                  <Icone nome={categoria.icone} />
                </span>
                <h3>{categoria.nome[idioma]}</h3>
                <p className="habilidades-contagem rotulo">
                  <span data-contagem>{textos.contagem(itens.length)}</span>
                  {categoria.rede && (
                    <>
                      {/* O ponto é enfeite: os espaços de fora ficam para o leitor de tela,
                          que recebe "8 itens ligados em rede", e não "8 itensligados em rede". */}{' '}
                      <span aria-hidden="true"> · </span>{' '}
                      <span className="habilidades-rede-longa">{textos.rede}</span>
                      <span className="habilidades-rede-curta">{textos.redeCurta}</span>
                    </>
                  )}
                </p>
              </div>
              <ul className="habilidades-itens">
                {itens.map((item) => (
                  <li key={item.id} className="habilidades-item">
                    {item.nome}
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
