// A seção de projetos (R-03): o destaque aberto e, nos outros, o nome, o estado, uma linha, as
// tecnologias, o botão "Detalhes" e os links. O botão é um <details> nativo: abre e fecha sem
// JavaScript, e a seção não tem ilha.
import type { Conteudo, Projeto } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { partesDoProjeto } from './partes';

/** A frase da abertura conta os projetos de finanças do conteúdo; sem nenhum, ela some. */
export function fraseDosProjetos(idioma: Idioma, { projetos }: Conteudo): string | undefined {
  const deFinancas = projetos.filter(({ financas }) => financas).length;
  return deFinancas > 0 ? TEXTOS[idioma].projetos.abertura(deFinancas) : undefined;
}

interface PropriedadesDoProjeto {
  idioma: Idioma;
  projeto: Projeto;
}

/** As usadas e as planejadas em listas separadas, com a palavra depois das planejadas. */
function Tecnologias({ idioma, projeto }: PropriedadesDoProjeto) {
  const { tecnologias, tecnologiasPlanejadas } = projeto;
  const textos = TEXTOS[idioma].projetos;
  if (!tecnologias && !tecnologiasPlanejadas) return null;
  return (
    <div className="projetos-tecnologias">
      {tecnologias && (
        <ul className="inicio-fila" aria-label={textos.tecnologias}>
          {tecnologias.map((nome) => (
            <li key={nome}>{nome}</li>
          ))}
        </ul>
      )}
      {tecnologiasPlanejadas && (
        <div className="inicio-fila">
          <ul className="inicio-fila" aria-label={textos.tecnologiasPlanejadas}>
            {tecnologiasPlanejadas.map((nome) => (
              <li key={nome}>{nome}</li>
            ))}
          </ul>
          <p className="projetos-planejada">{textos.planejada}</p>
        </div>
      )}
    </div>
  );
}

/** O que não coube na linha à vista. Sem nada para mostrar, o botão some. */
function Detalhes({ idioma, projeto, aberto }: PropriedadesDoProjeto & { aberto: boolean }) {
  const textos = TEXTOS[idioma].projetos;
  const { feitoComIa, cliente, titulo } = projeto;
  const campos = partesDoProjeto(projeto).detalhes.map(({ campo, texto }) => ({
    rotulo: textos.rotulos[campo],
    texto: texto[idioma],
  }));
  if (cliente) campos.push({ rotulo: textos.cliente, texto: cliente.nome });
  if (campos.length === 0 && !feitoComIa) return null;
  return (
    <details open={aberto}>
      <summary className="projetos-botao">
        {/* O espaço entre os dois textos fica fora do trecho escondido, para o nome do botão
            sair "Detalhes de X", e não "Detalhesde X". */}
        {textos.detalhes} <span className="so-leitor">{textos.doProjeto(titulo[idioma])}</span>
      </summary>
      <div className="projetos-conteudo">
        {campos.length > 0 && (
          <dl>
            {campos.map(({ rotulo, texto }) => (
              <div key={rotulo}>
                <dt className="projetos-rotulo rotulo">{rotulo}</dt>
                <dd>{texto}</dd>
              </div>
            ))}
          </dl>
        )}
        {feitoComIa && <p className="projetos-ia">{feitoComIa[idioma]}</p>}
      </div>
    </details>
  );
}

/** O código e a demonstração. Sem a demonstração, o aviso entra no lugar dela (R-03). */
function Links({ idioma, projeto }: PropriedadesDoProjeto) {
  const textos = TEXTOS[idioma].projetos;
  const { repositorio, demonstracao, titulo } = projeto;
  const doProjeto = <span className="so-leitor">{textos.doProjeto(titulo[idioma])}</span>;
  return (
    <div className="projetos-links inicio-fila">
      {repositorio && (
        <a className="link link-externo" href={repositorio}>
          {textos.codigo} {doProjeto}
        </a>
      )}
      {demonstracao ? (
        <a className="link link-externo" href={demonstracao}>
          {textos.demonstracao} {doProjeto}
        </a>
      ) : (
        <p className="projetos-sem-demonstracao">{textos.semDemonstracao}</p>
      )}
    </div>
  );
}

function UmProjeto({ idioma, projeto, aberto }: PropriedadesDoProjeto & { aberto: boolean }) {
  const textos = TEXTOS[idioma].projetos;
  const { linha } = partesDoProjeto(projeto);
  return (
    <article>
      <h3>{projeto.titulo[idioma]}</h3>
      <p className="projetos-estado">{textos.estados[projeto.estado]}</p>
      {linha && (
        <>
          {aberto && (
            <p className="projetos-rotulo-da-linha projetos-rotulo rotulo">
              {textos.rotulos[linha.campo]}
            </p>
          )}
          <p className="projetos-linha">{linha.texto[idioma]}</p>
        </>
      )}
      <Tecnologias idioma={idioma} projeto={projeto} />
      <Detalhes idioma={idioma} projeto={projeto} aberto={aberto} />
      <Links idioma={idioma} projeto={projeto} />
    </article>
  );
}

export function Projetos({ idioma, conteudo }: PropriedadesDaSecao) {
  return (
    <Secao id="projetos" idioma={idioma} frase={fraseDosProjetos(idioma, conteudo)}>
      <div className="projetos inicio-simples">
        {/* Os projetos já vêm na ordem da página, com os destaques antes (validar.ts): o destaque
          que fica aberto é o primeiro. */}
        {conteudo.projetos.map((projeto, i) => (
          <UmProjeto
            key={projeto.id}
            idioma={idioma}
            projeto={projeto}
            aberto={i === 0 && projeto.destaque === true}
          />
        ))}
      </div>
    </Secao>
  );
}
