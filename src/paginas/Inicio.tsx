// O início de um idioma: o cabeçalho com o menu, o topo, as seções que têm conteúdo e o rodapé.
import type { Secao } from '../idiomas/tipos';
import { Certificacoes } from '../secoes/certificacoes/Certificacoes';
import { Contato } from '../secoes/contato/Contato';
import { Ecossistema } from '../secoes/ecossistema/Ecossistema';
import { secoesExistentes } from '../secoes/existentes';
import { Experiencia } from '../secoes/experiencia/Experiencia';
import { Habilidades } from '../secoes/habilidades/Habilidades';
import { Projetos } from '../secoes/projetos/Projetos';
import { QuemConstroi } from '../secoes/quem-constroi/QuemConstroi';
import type { PropriedadesDaSecao } from '../secoes/Secao';
import { Sobre } from '../secoes/sobre/Sobre';
import { Topo } from '../secoes/topo/Topo';
import { Cabecalho, Disponibilidade } from './Cabecalho';
import { LugarDoMenu } from './LugarDoMenu';
import { Marca, partesDoNome } from './Marca';
import { Rodape } from './Rodape';

/** O componente de cada seção (Estratégia como mapa). A ordem é a das SECOES (tipos.ts). */
const COMPONENTES: Readonly<Record<Secao, (props: PropriedadesDaSecao) => React.JSX.Element>> = {
  projetos: Projetos,
  ecossistema: Ecossistema,
  'quem-constroi': QuemConstroi,
  habilidades: Habilidades,
  experiencia: Experiencia,
  'sobre-mim': Sobre,
  certificacoes: Certificacoes,
  contato: Contato,
};

interface Propriedades extends PropriedadesDaSecao {
  /** O endereço da foto do topo, se houver (R-01). */
  retrato?: string;
}

export function Inicio({ idioma, conteudo, curriculo, retrato }: Propriedades) {
  const { topo, contato } = conteudo.site;
  const secoes = secoesExistentes(conteudo);
  return (
    <>
      <Cabecalho idioma={idioma} comContato>
        <Disponibilidade idioma={idioma} modalidade={topo.modalidade[idioma]} />
        <LugarDoMenu idioma={idioma} secoes={secoes} marca={partesDoNome(topo.nome)[0]} />
        <Marca nome={topo.nome} />
      </Cabecalho>
      <main className="inicio">
        <Topo
          idioma={idioma}
          topo={topo}
          contato={contato}
          curriculo={curriculo}
          retrato={retrato}
        />
        {secoes.map((secao) => {
          const Componente = COMPONENTES[secao];
          return (
            <Componente key={secao} idioma={idioma} conteudo={conteudo} curriculo={curriculo} />
          );
        })}
      </main>
      <Rodape idioma={idioma} topo={topo} contato={contato} />
    </>
  );
}
