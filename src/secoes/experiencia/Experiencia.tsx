// A seção de experiência (R-05): uma porta por trabalho, na ordem do conteúdo. Aqui o conteúdo vira o
// texto de cada porta, no idioma da página; quem o desenha é Portas.tsx.
import type { Experiencia as Registro } from '../../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { Portas, type Porta } from './Portas';

const correHoje = ({ atual, inicio, fim }: Registro) =>
  atual === true || (inicio !== undefined && fim === undefined);

/** O mês por extenso, como "março de 2026"; o conteúdo traz AAAA-MM. */
function mesPorExtenso(idioma: Idioma, mes: string): string {
  const formato = new Intl.DateTimeFormat(TEXTOS[idioma].lang, {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return formato.format(new Date(`${mes}-01T00:00:00Z`));
}

/** Terminado, só os anos; em andamento, desde quando. Sem a data de início, o período some. */
function periodoDe(idioma: Idioma, { atual, inicio, fim }: Registro): string | undefined {
  const textos = TEXTOS[idioma].experiencia;
  if (atual) return textos.atual;
  if (!inicio) return undefined;
  if (!fim) return textos.desde(mesPorExtenso(idioma, inicio));
  const [de, ate] = [inicio.slice(0, 4), fim.slice(0, 4)];
  return de === ate ? de : textos.entre(de, ate);
}

/** Freelance é a mesma palavra nos dois idiomas, e por isso não está no dicionário. */
function nomeDoVinculo(idioma: Idioma, { vinculo }: Registro): string | undefined {
  return vinculo === 'freelance' ? 'Freelance' : vinculo && TEXTOS[idioma].experiencia.clt;
}

/**
 * O nome grande é o da empresa; sem ela, o vínculo; sem os dois, o papel. O que virou nome não se
 * repete na linha de baixo.
 */
function portaDe(idioma: Idioma, registro: Registro): Porta {
  const vinculo = nomeDoVinculo(idioma, registro);
  const papel = { texto: registro.papel[idioma], lang: langDoTexto(registro.papel) };
  const empresa = registro.empresa?.nome;
  const nome = empresa ?? vinculo;
  return {
    id: registro.id,
    nome: nome === undefined ? papel : { texto: nome },
    papel: nome === undefined ? undefined : papel,
    vinculo: empresa === undefined ? undefined : vinculo,
    periodo: periodoDe(idioma, registro),
    itens: registro.itens.map((item) => item[idioma]),
  };
}

export function Experiencia({ idioma, conteudo }: PropriedadesDaSecao) {
  const { experiencias } = conteudo;
  const aoMesmoTempo = experiencias.length > 1 && experiencias.every(correHoje);
  const portas = experiencias.map((registro) => portaDe(idioma, registro));
  return (
    <Secao
      id="experiencia"
      idioma={idioma}
      frase={TEXTOS[idioma].experiencia.abertura(experiencias.length, aoMesmoTempo)}
    >
      <LugarDaIlha secao="experiencia" propriedades={{ portas }}>
        <Portas portas={portas} />
      </LugarDaIlha>
    </Secao>
  );
}
