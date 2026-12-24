// A seção de habilidades (R-11): as categorias, cada uma com os seus itens, montadas e legíveis já no
// HTML do build. Aqui se decide o que aparece e em que cor; a Caixa mostra e, no navegador, se mexe.
import { TEXTOS } from '../../idiomas/textos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { Caixa, type CategoriaNaCaixa, type PropriedadesDaCaixa } from './Caixa';
import { CORES_EM_ORDEM } from './cores';

function categoriasDaPagina({
  idioma,
  conteudo,
}: Pick<PropriedadesDaSecao, 'idioma' | 'conteudo'>): CategoriaNaCaixa[] {
  let coloridas = 0;
  return (
    conteudo.site.habilidades.categorias
      // As habilidades já vêm na ordem da página (validar.ts).
      .map(({ id, nome, rede }) => ({
        id,
        nome: nome[idioma],
        rede,
        itens: conteudo.habilidades
          .filter(({ categoria }) => categoria === id)
          .map((item) => ({ id: item.id, nome: item.nome })),
      }))
      // A categoria sem itens some, e não gasta uma cor.
      .filter(({ itens }) => itens.length > 0)
      // A que tem os itens ligados em rede é a escura; as outras seguem a ordem do catálogo.
      .map(({ rede, ...categoria }) => ({
        ...categoria,
        cor: rede ? 'ia' : corDaVez(coloridas++),
      }))
  );
}

const corDaVez = (posicao: number) =>
  CORES_EM_ORDEM[posicao % CORES_EM_ORDEM.length] ?? CORES_EM_ORDEM[0];

export function Habilidades({ idioma, conteudo }: PropriedadesDaSecao) {
  const { abertura, categorias, baguncar, montar } = TEXTOS[idioma].habilidades;
  const caixa: PropriedadesDaCaixa = {
    categorias: categoriasDaPagina({ idioma, conteudo }),
    textos: { categorias, baguncar, montar },
  };
  return (
    <Secao id="habilidades" idioma={idioma} frase={abertura} fraseSoNoDesktop>
      <LugarDaIlha secao="habilidades" propriedades={caixa}>
        <Caixa categorias={caixa.categorias} textos={caixa.textos} />
      </LugarDaIlha>
    </Secao>
  );
}
