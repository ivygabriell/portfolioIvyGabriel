// As cores de cada projeto, num lugar só: Projetos e o Ecossistema usam estas (R-03 e R-37). A do
// nome é também a do bot; a do disco é o fundo da ilustração. As duas são cores do Bot.
import type { CorDoBot } from '../../../bots/Bot';
import { ILUSTRACOES, type Ilustracao, type Projeto } from '../../../conteudo/esquemas';

export interface CoresDoProjeto {
  readonly nome: CorDoBot;
  readonly disco: CorDoBot;
}

// Cada desenho tem o disco em que ele se destaca: o cartão, que é escuro, fica sobre a mostarda.
const POR_ILUSTRACAO: Readonly<Record<Ilustracao, CoresDoProjeto>> = {
  moedas: { nome: 'builder', disco: 'builder' },
  cartao: { nome: 'lead', disco: 'designer' },
  cubos: { nome: 'topo', disco: 'lead' },
  esferas: { nome: 'revisao', disco: 'topo' },
};
const NA_ORDEM = Object.values(POR_ILUSTRACAO);

/** A cor vem da ilustração. Sem ela, vem da posição do projeto na lista inteira do conteúdo. */
export function coresDoProjeto(projeto: Projeto, todos: readonly Projeto[]): CoresDoProjeto {
  if (projeto.ilustracao) return POR_ILUSTRACAO[projeto.ilustracao];
  const posicao = todos.findIndex(({ id }) => id === projeto.id);
  return NA_ORDEM[posicao % ILUSTRACOES.length] ?? POR_ILUSTRACAO.moedas;
}
