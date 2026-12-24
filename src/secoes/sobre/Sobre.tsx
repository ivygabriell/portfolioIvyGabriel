// A seção sobre mim (R-19): o texto, as soft skills, o prêmio e as certificações por emissor. O
// que falta no conteúdo some.
import { useId } from 'react';
import type { Conteudo, Premio, Site } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { porEmissor, type Emissor, type Grupo } from './emissores';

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

/** Um grupo de temas. O nome dele é o rótulo da lista (aria-labelledby), e não um título. */
function GrupoDeTemas({ grupo }: { grupo: Grupo }) {
  const nome = useId();
  return (
    <div>
      <p id={nome}>{grupo.nome}</p>
      <ul aria-labelledby={nome}>
        {grupo.temas.map((tema) => (
          <li key={tema}>{tema}</li>
        ))}
      </ul>
    </div>
  );
}

/**
 * As certificações de um emissor: a linha com o nome e as horas, e os grupos de temas. A linha dá
 * nome ao conjunto, para quem ouve saber de quem é cada grupo quando há dois emissores.
 */
function CertificacoesDoEmissor({ idioma, emissor }: { idioma: Idioma; emissor: Emissor }) {
  const linha = useId();
  const textos = TEXTOS[idioma].sobre;
  return (
    <div className="sobre-emissor" role="group" aria-labelledby={linha}>
      <p className="sobre-linha-do-emissor" id={linha}>
        {emissor.emissor}
        {emissor.horas !== undefined && ` · ${textos.horas(emissor.horas)}`}
      </p>
      {emissor.grupos.map((grupo) => (
        <GrupoDeTemas key={grupo.nome} grupo={grupo} />
      ))}
    </div>
  );
}

export function Sobre({ idioma, conteudo }: { idioma: Idioma; conteudo: Conteudo }) {
  const { texto, softSkills, premio } = conteudo.site.sobreMim;
  const emissores = porEmissor(conteudo.certificacoes, idioma);
  return (
    <div className="sobre">
      {texto && (
        <div className="sobre-texto">
          {texto.map((paragrafo) => (
            <p key={paragrafo.pt}>{paragrafo[idioma]}</p>
          ))}
        </div>
      )}
      {softSkills.length > 0 && <SoftSkills idioma={idioma} softSkills={softSkills} />}
      {premio && <BlocoDoPremio idioma={idioma} premio={premio} />}
      {emissores.length > 0 && (
        <div className="sobre-certificacoes">
          <h3>{TEXTOS[idioma].sobre.certificacoes}</h3>
          {emissores.map((emissor) => (
            <CertificacoesDoEmissor key={emissor.emissor} idioma={idioma} emissor={emissor} />
          ))}
        </div>
      )}
    </div>
  );
}
