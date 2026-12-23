// O lugar da ilha "Quem constrói" (R-38), no fim da seção de projetos. A faixa já sai parada no HTML,
// com as falas em texto; o data-propriedades leva ao navegador o que a ilha precisa para se montar
// por cima dela (ilhas.tsx).
import type { Site } from '../../conteudo/esquemas';
import { NOME_DO_BOT, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { QuemConstroi, type PropriedadesDeQuemConstroi } from '../../ilhas/QuemConstroi';
import type { NomeDoBot } from '../../paginas/Bot';

/** A ordem da linha de montagem (design-system.md, 1A). */
const FILA: readonly NomeDoBot[] = ['builder', 'designer', 'revisao', 'lead'];

interface Propriedades {
  idioma: Idioma;
  falas: Site['falasDosBots'];
}

/** Sem nenhuma fala, a faixa some. */
export function LugarDeQuemConstroi({ idioma, falas = {} }: Propriedades) {
  if (!FILA.some((bot) => falas[bot])) return null;
  const textos = TEXTOS[idioma].quemConstroi;
  const nomes = { ...NOME_DO_BOT, revisao: textos.revisao };
  const faixa: PropriedadesDeQuemConstroi = {
    titulo: textos.titulo,
    dica: textos.dica,
    fechar: textos.fechar,
    bots: FILA.map((bot) => ({
      bot,
      nome: nomes[bot],
      nomeDoBotao: textos.nomeDoBotao(nomes[bot]),
      fala: falas[bot]?.[idioma],
    })),
  };
  return (
    <div data-ilha="quem-constroi" data-propriedades={JSON.stringify(faixa)}>
      <QuemConstroi
        titulo={faixa.titulo}
        dica={faixa.dica}
        fechar={faixa.fechar}
        bots={faixa.bots}
      />
    </div>
  );
}
