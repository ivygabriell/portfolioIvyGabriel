// A seção de projetos (R-03), em linhas: o destaque aberto e, nos outros, o nome, o estado, uma
// linha, as tecnologias, o botão "Detalhes" e os links. O botão é um <details> nativo: abre e
// fecha sem JavaScript. A peça API abre a seção, ligada ao trilho (R-36), e a faixa dos bots, que é uma
// ilha, a fecha (R-38).
import type { Conteudo, Projeto } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { API } from '../../pecas/API';
import { IconeDaIa, IconeDoAviso, IconeDoEstado, Seta } from './Icones';
import { LugarDeQuemConstroi } from './LugarDeQuemConstroi';
import { partesDoProjeto } from './partes';

/** A peça API, que abre a seção ao lado do título (Inicio.tsx), ligada ao trilho. */
export function PecasDeProjetos({ idioma }: { idioma: Idioma }) {
  return (
    <div className="projetos-peca">
      <API idioma={idioma} />
    </div>
  );
}

/** A frase da abertura conta os projetos de finanças do conteúdo; sem nenhum, ela some. */
export function fraseDosProjetos(idioma: Idioma, { projetos }: Conteudo): string | undefined {
  const deFinancas = projetos.filter(({ financas }) => financas).length;
  return deFinancas > 0 ? TEXTOS[idioma].projetos.abertura(deFinancas) : undefined;
}

interface PropriedadesDoProjeto {
  idioma: Idioma;
  projeto: Projeto;
}

/** As usadas com contorno contínuo; as planejadas, tracejadas e com a palavra depois delas. */
function Tecnologias({ idioma, projeto }: PropriedadesDoProjeto) {
  const { tecnologias, tecnologiasPlanejadas } = projeto;
  const textos = TEXTOS[idioma].projetos;
  if (!tecnologias && !tecnologiasPlanejadas) return null;
  return (
    <div className="projetos-tecnologias">
      {tecnologias && (
        <ul className="projetos-lista" aria-label={textos.tecnologias}>
          {tecnologias.map((nome) => (
            <li key={nome} className="projetos-tecnologia">
              {nome}
            </li>
          ))}
        </ul>
      )}
      {tecnologiasPlanejadas && (
        <div className="projetos-lista">
          <ul className="projetos-lista" aria-label={textos.tecnologiasPlanejadas}>
            {tecnologiasPlanejadas.map((nome) => (
              <li key={nome} className="projetos-tecnologia projetos-tecnologia-planejada">
                {nome}
              </li>
            ))}
          </ul>
          <span className="projetos-planejada rotulo">{textos.planejada}</span>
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
    <details className="projetos-detalhes" open={aberto}>
      <summary className="projetos-botao botao">
        {/* O espaço entre os dois textos fica fora do trecho escondido, para o nome do botão
            sair "Detalhes de X", e não "Detalhesde X". */}
        <span>
          {textos.detalhes} <span className="so-leitor">{textos.doProjeto(titulo[idioma])}</span>
        </span>
        <Seta />
      </summary>
      <div className="projetos-conteudo">
        {campos.length > 0 && (
          <dl className="projetos-campos">
            {campos.map(({ rotulo, texto }) => (
              <div key={rotulo}>
                <dt className="projetos-rotulo rotulo">{rotulo}</dt>
                <dd className="projetos-campo">{texto}</dd>
              </div>
            ))}
          </dl>
        )}
        {feitoComIa && (
          <p className="projetos-ia">
            <IconeDaIa />
            <span>{feitoComIa[idioma]}</span>
          </p>
        )}
      </div>
    </details>
  );
}

/** O código e a demonstração. Sem a demonstração, o aviso entra no lugar dela (R-03). */
function Links({ idioma, projeto, aberto }: PropriedadesDoProjeto & { aberto: boolean }) {
  const textos = TEXTOS[idioma].projetos;
  const { repositorio, demonstracao, titulo } = projeto;
  const doProjeto = <span className="so-leitor">{textos.doProjeto(titulo[idioma])}</span>;
  return (
    <div className="projetos-links">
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
        <p className="projetos-sem-demonstracao">
          {/* Como nas telas, só o destaque leva o ícone: nas linhas, a coluna é estreita. */}
          {aberto && <IconeDoAviso />}
          <span>{textos.semDemonstracao}</span>
        </p>
      )}
    </div>
  );
}

function LinhaDeProjeto({ idioma, projeto, aberto }: PropriedadesDoProjeto & { aberto: boolean }) {
  const textos = TEXTOS[idioma].projetos;
  const { linha } = partesDoProjeto(projeto);
  return (
    <article className={`projetos-projeto ${aberto ? 'projetos-destaque' : 'projetos-em-linha'}`}>
      <div>
        <div className="projetos-cabeca">
          <h3 className="projetos-titulo">{projeto.titulo[idioma]}</h3>
          <p className="projetos-estado rotulo">
            <IconeDoEstado estado={projeto.estado} />
            <span>{textos.estados[projeto.estado]}</span>
          </p>
        </div>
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
      </div>
      <div className="projetos-acoes">
        <Detalhes idioma={idioma} projeto={projeto} aberto={aberto} />
        <Links idioma={idioma} projeto={projeto} aberto={aberto} />
      </div>
    </article>
  );
}

export function Projetos({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  return (
    <div className="projetos">
      {/* Os projetos já vêm na ordem da página, com os destaques antes (validar.ts): o destaque
          que fica aberto é o primeiro. */}
      {conteudo.projetos.map((projeto, i) => (
        <LinhaDeProjeto
          key={projeto.id}
          idioma={idioma}
          projeto={projeto}
          aberto={i === 0 && projeto.destaque === true}
        />
      ))}
      <LugarDeQuemConstroi idioma={idioma} falas={conteudo.site.falasDosBots} />
    </div>
  );
}
