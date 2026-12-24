// A seção sobre mim (R-19): o texto, as soft skills e o prêmio. O que falta no conteúdo some.
import { useId } from 'react';
import type { Premio, Site } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { Secao, type PropriedadesDaSecao } from '../Secao';

function SoftSkills({
  idioma,
  softSkills,
}: {
  idioma: Idioma;
  softSkills: Site['sobreMim']['softSkills'];
}) {
  const textos = TEXTOS[idioma].sobre;
  const acessos = useId();
  return (
    <div className="sobre-acessos">
      <p id={acessos} className="rotulo">
        {textos.acessos}
      </p>
      <ul aria-labelledby={acessos}>
        {softSkills.map((softSkill) => (
          <li key={softSkill.pt} className="sobre-acesso">
            {`${softSkill[idioma]} · ${textos.liberado}`}
          </li>
        ))}
      </ul>
    </div>
  );
}

function BlocoDoPremio({ idioma, premio }: { idioma: Idioma; premio: Premio }) {
  const textos = TEXTOS[idioma].sobre;
  return (
    <div className="sobre-premio">
      <h3>
        {/* Num nó só: o Chromium tira do nome os nós que só têm espaço. */}
        {`${textos.ordinal(premio.colocacao)} ${textos.lugar} ${premio.evento[idioma]}`}
      </h3>
      <p className="sobre-frase">
        {premio.duracao[idioma]}: {premio.frase[idioma]}
      </p>
      <p>{premio.valor[idioma]}</p>
      {premio.link && (
        <a className="link link-externo" href={premio.link}>
          {`${textos.verPost} `}
          <span className="so-leitor">{textos.sobreOPremio}</span>
        </a>
      )}
    </div>
  );
}

export function Sobre({ idioma, conteudo }: PropriedadesDaSecao) {
  const { texto, softSkills, premio } = conteudo.site.sobreMim;
  return (
    <Secao id="sobre-mim" idioma={idioma}>
      <div className="sobre inicio-simples">
        {texto && (
          <div className="sobre-texto">
            {texto.map((paragrafo) => (
              <p key={paragrafo.pt}>{paragrafo[idioma]}</p>
            ))}
          </div>
        )}
        {softSkills.length > 0 && <SoftSkills idioma={idioma} softSkills={softSkills} />}
        {premio && <BlocoDoPremio idioma={idioma} premio={premio} />}
      </div>
    </Secao>
  );
}
