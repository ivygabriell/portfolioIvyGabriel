// As paradas do Ecossistema (R-37), prontas para a página: o projeto inteiro no lugar do id.
import type { Conteudo, Projeto, Site } from './esquemas';

type ParadaDoSite = NonNullable<Site['ecossistema']>['paradas'][number];

export interface Parada {
  readonly projeto: Projeto;
  readonly frase: ParadaDoSite['frase'];
  /** O projeto do método com IA, que fica fora do caminho do pagamento. */
  readonly metodo: boolean;
}

/**
 * As paradas na ordem do conteúdo. O pagamento precisa de pelo menos dois projetos para ter um
 * caminho, e o do método não conta: sem isso, a lista vem vazia, e a seção some.
 */
export function paradasDoEcossistema({ site, projetos }: Conteudo): Parada[] {
  const porId = new Map(projetos.map((projeto) => [projeto.id, projeto]));
  const paradas = (site.ecossistema?.paradas ?? []).flatMap(({ projeto: id, frase, metodo }) => {
    const projeto = porId.get(id);
    // validar.ts já recusou o id que não existe.
    return projeto ? [{ projeto, frase, metodo: metodo ?? false }] : [];
  });
  return paradas.filter(({ metodo }) => !metodo).length >= 2 ? paradas : [];
}
