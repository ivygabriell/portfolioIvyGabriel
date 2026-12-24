// A seção sobre mim (R-19), na variação 4B, Crachá: o crachá com o texto e as soft skills, a
// medalha do prêmio e um cartão perfurado por emissor das certificações. O crachá e a medalha
// pendem de um cordão que sai da peça Autenticação (R-36). O que falta no conteúdo some, com o
// cordão dele. Tudo sai parado no HTML: o movimento é de outra tarefa.
import { useId } from 'react';
import type { Conteudo, Premio, Site } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Autenticacao } from '../../pecas/Autenticacao';
import { Chave, Cordao, EnfeitesDoCartao, Medalha } from './Desenhos';
import { porEmissor, type Emissor } from './emissores';

/** A peça Autenticação, que abre a seção ao lado do título (Inicio.tsx), ligada ao trilho. */
export function PecasDoSobre({ idioma }: { idioma: Idioma }) {
  return (
    <div className="sobre-peca">
      <Autenticacao idioma={idioma} />
    </div>
  );
}

/** O texto e as soft skills; o que falta some. */
function Cracha({ idioma, sobreMim }: { idioma: Idioma; sobreMim: Site['sobreMim'] }) {
  const textos = TEXTOS[idioma].sobre;
  const acessos = useId();
  const { texto, softSkills } = sobreMim;
  return (
    <div className="sobre-cracha">
      <p className="sobre-faixa rotulo">{textos.cracha}</p>
      {texto && <p className="sobre-texto">{texto[idioma]}</p>}
      {softSkills.length > 0 && (
        <div className="sobre-acessos">
          <p id={acessos} className="sobre-rotulo rotulo">
            {textos.acessos}
          </p>
          <ul aria-labelledby={acessos}>
            {softSkills.map((softSkill) => (
              <li key={softSkill.pt} className="sobre-acesso">
                <div className="sobre-acesso-linha">
                  <Chave />
                  <span className="sobre-qualidade">{softSkill[idioma]}</span>{' '}
                  <span className="sobre-liberado">
                    <span className="sobre-liberado-texto">{textos.liberado}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** A medalha e o texto do prêmio. O cordão que sai do trilho só vale no celular, com o crachá. */
function FiguraDoPremio({
  idioma,
  premio,
  comCracha,
}: {
  idioma: Idioma;
  premio: Premio;
  comCracha: boolean;
}) {
  const textos = TEXTOS[idioma].sobre;
  const numero = textos.ordinal(premio.colocacao);
  return (
    <figure className="sobre-premio">
      {comCracha && <Cordao de="trilho" />}
      <Medalha numero={numero} lugar={textos.lugar} />
      <figcaption className="sobre-legenda">
        <h3 className="sobre-titulo-do-premio">
          {/* Num nó só: o Chromium tira do nome os nós que só têm espaço. */}
          {`${numero} ${textos.lugar} ${premio.evento[idioma]}`}
        </h3>
        <p className="sobre-frase">
          {premio.duracao[idioma]}: {premio.frase[idioma]}
        </p>
        <p className="sobre-valor">{premio.valor[idioma]}</p>
        {premio.link && (
          <a className="link link-externo" href={premio.link}>
            {`${textos.verPost} `}
            <span className="so-leitor">{textos.sobreOPremio}</span>
          </a>
        )}
      </figcaption>
    </figure>
  );
}

/**
 * O cartão de um emissor. A linha com o nome e as horas é o rótulo da lista, e não um título: ela
 * nomeia os temas (aria-labelledby), e a seção não ganha um nível só para um dado do cartão.
 */
function CartaoDoEmissor({ idioma, emissor }: { idioma: Idioma; emissor: Emissor }) {
  const textos = TEXTOS[idioma].sobre;
  const linha = useId();
  return (
    <div className="sobre-emissor">
      <p id={linha} className="sobre-linha-do-emissor">
        {emissor.emissor}
        {emissor.horas !== undefined && ` · ${textos.horas(emissor.horas)}`}
      </p>
      <div className="sobre-cartao">
        <EnfeitesDoCartao />
        <ul className="sobre-temas" aria-labelledby={linha}>
          {emissor.temas.map((tema) => (
            <li key={tema} className="sobre-tema">
              {tema}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function Sobre({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const { sobreMim } = conteudo.site;
  const { texto, softSkills, premio } = sobreMim;
  const comCracha = texto !== undefined || softSkills.length > 0;
  const emissores = porEmissor(conteudo.certificacoes, idioma);
  return (
    <div className="sobre">
      {(comCracha || premio) && (
        <div className={`sobre-varal ${comCracha ? '' : 'sobre-varal-sem-cracha'}`.trim()}>
          <Cordao de="peca" />
          <Cordao de="reto" />
          {comCracha && (
            <>
              <Cracha idioma={idioma} sobreMim={sobreMim} />
              <Cordao de="cracha" />
            </>
          )}
          {premio && <FiguraDoPremio idioma={idioma} premio={premio} comCracha={comCracha} />}
        </div>
      )}
      {emissores.length > 0 && (
        <div
          className={`sobre-certificacoes ${emissores.length === 1 ? 'sobre-um-emissor' : ''}`.trim()}
        >
          <h3 className="sobre-titulo">{TEXTOS[idioma].sobre.certificacoes}</h3>
          {emissores.map((emissor) => (
            <CartaoDoEmissor key={emissor.emissor} idioma={idioma} emissor={emissor} />
          ))}
        </div>
      )}
    </div>
  );
}
