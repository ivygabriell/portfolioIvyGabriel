// O disco ao lado do projeto: a ilustração em cima da cor dela, e o bot na cor do nome. É enfeite.
import { Bot } from '../../bots/Bot';
import { Ilustracao } from './ilustracoes/Ilustracao';
import type { ProjetoDoLetreiro } from './Letreiro';

interface Propriedades {
  projeto: ProjetoDoLetreiro;
  /** A ilustração se monta: primeiro a malha, depois a cor. */
  monta?: boolean;
}

export function Disco({ projeto, monta = false }: Propriedades) {
  const { id, ilustracao, cores } = projeto;
  return (
    // A classe do bot dá ao disco a cor, em --corpo.
    <div className={`projetos-disco bot-cor-${cores.disco}`} aria-hidden="true">
      {ilustracao && (
        // Com outra key, o React troca o elemento, e a montagem recomeça.
        <span key={id} className={monta ? 'projetos-desenho projetos-monta' : 'projetos-desenho'}>
          <Ilustracao nome={ilustracao} />
        </span>
      )}
      <span className="projetos-bot">
        <Bot cor={cores.nome} tamanho="projetos" />
      </span>
    </div>
  );
}
