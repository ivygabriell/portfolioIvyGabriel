// A seção de habilidades (R-11): cada categoria com o nome, a contagem e a lista dos itens. A
// categoria marcada com rede diz, ao lado da contagem, que os itens são ligados em rede.
import type { Conteudo } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';

export function Habilidades({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const textos = TEXTOS[idioma].habilidades;
  // A categoria sem itens some (R-11). As habilidades já vêm na ordem da página (validar.ts).
  const categorias = conteudo.site.habilidades.categorias
    .map((categoria) => ({
      categoria,
      itens: conteudo.habilidades.filter((item) => item.categoria === categoria.id),
    }))
    .filter(({ itens }) => itens.length > 0);

  return (
    <div className="habilidades">
      {categorias.map(({ categoria, itens }) => (
        <section key={categoria.id}>
          <h3>{categoria.nome[idioma]}</h3>
          <p className="habilidades-contagem">
            <span data-contagem>{textos.contagem(itens.length)}</span>
            {categoria.rede && ` · ${textos.rede}`}
          </p>
          <ul>
            {itens.map((item) => (
              <li key={item.id}>{item.nome}</li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
