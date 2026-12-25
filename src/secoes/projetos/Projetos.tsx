// A seção de projetos (R-03): escolhe, no conteúdo, o que o letreiro mostra no idioma da página. O
// cliente de freelance fica no conteúdo, e a página não o mostra (decisão de 2026-12-24).
import type { Conteudo } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { coresDoProjeto } from './ilustracoes/cores';
import { Letreiro, type PropriedadesDoLetreiro } from './Letreiro';

/** A frase da abertura conta os projetos de finanças do conteúdo; sem nenhum, ela some. */
export function fraseDosProjetos(idioma: Idioma, { projetos, site }: Conteudo): string | undefined {
  const deFinancas = projetos.filter(({ financas }) => financas).length;
  const comMetodo = site.ecossistema?.paradas.some(({ metodo }) => metodo) ?? false;
  return deFinancas > 0 ? TEXTOS[idioma].projetos.abertura(deFinancas, comMetodo) : undefined;
}

function propriedadesDoLetreiro(idioma: Idioma, { projetos }: Conteudo): PropriedadesDoLetreiro {
  const textos = TEXTOS[idioma].projetos;
  return {
    projetos: projetos.map((projeto) => ({
      id: projeto.id,
      titulo: projeto.titulo[idioma],
      estado: textos.estados[projeto.estado],
      resumo: projeto.resumo[idioma],
      tecnologias: projeto.tecnologias,
      planejadas: projeto.tecnologiasPlanejadas,
      repositorio: projeto.repositorio,
      demonstracao: projeto.demonstracao,
      doProjeto: textos.doProjeto(projeto.titulo[idioma]),
      ilustracao: projeto.ilustracao,
      cores: coresDoProjeto(projeto, projetos),
    })),
    textos: {
      tecnologias: textos.tecnologias,
      planejada: textos.planejada,
      codigo: textos.codigo,
      codigoEmBreve: textos.codigoEmBreve,
      demonstracao: textos.demonstracao,
    },
  };
}

export function Projetos({ idioma, conteudo }: PropriedadesDaSecao) {
  const letreiro = propriedadesDoLetreiro(idioma, conteudo);
  return (
    <Secao
      id="projetos"
      idioma={idioma}
      className="projetos"
      frase={fraseDosProjetos(idioma, conteudo)}
    >
      <LugarDaIlha secao="projetos" propriedades={letreiro}>
        <Letreiro projetos={letreiro.projetos} textos={letreiro.textos} />
      </LugarDaIlha>
    </Secao>
  );
}
