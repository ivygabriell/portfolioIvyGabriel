// A seção de contato (R-06 e R-12): a seção inteira é o rosto de um bot, com o e-mail na testa e as
// opções embaixo dele. O título, a frase e o e-mail são HTML; as opções e os olhos são a ilha
// (Rosto.tsx), que já sai do build com tudo o que funciona sem JavaScript.
import { TEXTOS } from '../../idiomas/textos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { EMAIL } from './CopiarEmail';
import { Rosto, type Perfil, type PropriedadesDoRosto } from './Rosto';

// Até quantas letras a conta do Contato.css lê: dois algarismos.
const MAXIMO_DE_LETRAS = 99;

export function Contato({ idioma, conteudo, curriculo }: PropriedadesDaSecao) {
  const { contato, topo } = TEXTOS[idioma];
  const { email, linkedin, github } = conteudo.site.contato;
  // O tamanho do e-mail sai do número de letras dele. Sem style no HTML, o número vai em dois
  // atributos, um por algarismo, que o CSS sabe ler: 20 letras são '2' e '0'.
  const [dezenas, unidades] = String(Math.min(email.length, MAXIMO_DE_LETRAS)).padStart(2, '0');
  const perfis: Perfil[] = [];
  if (linkedin) perfis.push({ opcao: 'linkedin', nome: 'LinkedIn', endereco: linkedin });
  if (github) perfis.push({ opcao: 'github', nome: 'GitHub', endereco: github });
  const rosto: PropriedadesDoRosto = {
    copiar: contato.copiar,
    copiado: contato.copiado,
    naoCopiado: contato.naoCopiado,
    textoDoCurriculo: topo.curriculo,
    curriculo,
    perfis,
  };

  return (
    <div className="contato">
      <Secao id="contato" idioma={idioma}>
        <p className="contato-frase">{contato.abertura}</p>
        <p className="contato-testa">
          <a
            id={EMAIL}
            className="contato-email"
            href={`mailto:${email}`}
            data-dezenas={dezenas}
            data-unidades={unidades}
          >
            {email}
          </a>
        </p>
        <LugarDaIlha secao="contato" propriedades={rosto}>
          <Rosto
            copiar={rosto.copiar}
            copiado={rosto.copiado}
            naoCopiado={rosto.naoCopiado}
            textoDoCurriculo={rosto.textoDoCurriculo}
            curriculo={rosto.curriculo}
            perfis={rosto.perfis}
          />
        </LugarDaIlha>
      </Secao>
    </div>
  );
}
