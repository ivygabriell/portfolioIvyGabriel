// A seção de contato (R-06 e R-12): o e-mail, que abre o programa de e-mail, o botão de copiar, o
// currículo e os dois perfis. Só o copiar é uma ilha; o resto funciona sem JavaScript.
import { TEXTOS } from '../../idiomas/textos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { EMAIL, type PropriedadesDoCopiarEmail } from './CopiarEmail';

export function Contato({ idioma, conteudo, curriculo }: PropriedadesDaSecao) {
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
    <Secao id="contato" idioma={idioma} frase={textos.contato.abertura}>
      <div className="contato inicio-simples inicio-coluna">
        <p className="rotulo">{textos.rodape.email}</p>
        <a id={EMAIL} className="link" href={`mailto:${email}`}>
          {email}
        </a>
        <div className="copiar-email">
          <LugarDaIlha secao="contato" propriedades={copiar} />
        </div>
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
    </Secao>
  );
}
