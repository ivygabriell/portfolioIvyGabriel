// A seção de contato (R-06 e R-12): o e-mail, que abre o programa de e-mail, o botão de copiar, o
// currículo e os dois perfis. Só o copiar é uma ilha; o resto funciona sem JavaScript.
import type { Curriculo } from '../../conteudo/curriculo';
import type { Conteudo } from '../../conteudo/esquemas';
import { TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { EMAIL, type PropriedadesDoCopiarEmail } from '../../ilhas/CopiarEmail';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';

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
    <div className="contato inicio-coluna">
      <p className="rotulo">{textos.rodape.email}</p>
      <a id={EMAIL} className="link" href={`mailto:${email}`}>
        {email}
      </a>
      <div data-ilha="copiar-email" data-propriedades={JSON.stringify(copiar)} />
      {curriculo && (
        <LinkDoCurriculo
          curriculo={curriculo}
          texto={textos.topo.curriculo}
          className="botao botao-principal"
        />
      )}
      {links.length > 0 && (
        <ul className="contato-links inicio-fila">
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
