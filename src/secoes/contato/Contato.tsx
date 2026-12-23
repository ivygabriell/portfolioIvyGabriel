// A seção de contato (R-06 e R-12), como nas telas tela-*-2-habilidades-a-rodape.png: o e-mail
// grande, que abre o programa de e-mail, o botão de copiar, o currículo e os dois perfis. A peça
// Requisição e resposta fecha o trilho. Só o copiar é uma ilha; o resto funciona sem JavaScript.
import type { Curriculo } from '../../conteudo/curriculo';
import type { Conteudo } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { EMAIL, type PropriedadesDoCopiarEmail } from '../../ilhas/CopiarEmail';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { Requisicao } from '../../pecas/Requisicao';

/** A peça que abre a seção, ligada ao trilho, e a linha que diz que o sistema fechou. */
export function PecaDeContato({ idioma }: { idioma: Idioma }) {
  return (
    <div className="contato-pecas">
      <div className="contato-peca">
        <Requisicao idioma={idioma} />
      </div>
      <p className="rotulo contato-completo">{TEXTOS[idioma].contato.completo}</p>
    </div>
  );
}

interface Propriedades {
  idioma: Idioma;
  conteudo: Conteudo;
  curriculo?: Curriculo;
}

export function Contato({ idioma, conteudo, curriculo }: Propriedades) {
  const textos = TEXTOS[idioma];
  const { email, linkedin, github } = conteudo.site.contato;
  const copiar: PropriedadesDoCopiarEmail = {
    copiar: textos.contato.copiar,
    copiado: textos.contato.copiado,
    naoCopiado: textos.contato.naoCopiado,
  };
  const links = [
    ['LinkedIn', linkedin],
    ['GitHub', github],
  ].filter((link): link is [string, string] => Boolean(link[1]));

  return (
    <div className="contato">
      <div className="contato-endereco">
        <p className="rotulo contato-rotulo">{textos.rodape.email}</p>
        <a id={EMAIL} className="link contato-email" href={`mailto:${email}`}>
          {email}
        </a>
      </div>
      <div
        className="contato-copiar"
        data-ilha="copiar-email"
        data-propriedades={JSON.stringify(copiar)}
      />
      {curriculo && (
        <LinkDoCurriculo
          curriculo={curriculo}
          texto={textos.topo.curriculo}
          className="botao botao-principal contato-curriculo"
        />
      )}
      {links.length > 0 && (
        <ul className="contato-links">
          {links.map(([nome, href]) => (
            <li key={nome}>
              <a className="link link-externo" href={href}>
                {nome}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
