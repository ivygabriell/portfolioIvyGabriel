// As opções do contato e os olhos (R-06 e R-12). Sem JavaScript, as opções são links, e no lugar do
// copiar fica uma vaga. Com a ilha montada, o copiar entra na vaga.
import { useSyncExternalStore } from 'react';
import { Olhos } from '../../bots/Bot';
import type { Curriculo } from '../../conteudo/curriculo';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { AvisoDoCopiar, useCopiarEmail } from './CopiarEmail';

export interface Perfil {
  readonly opcao: 'linkedin' | 'github';
  readonly nome: string;
  readonly endereco: string;
}

export interface PropriedadesDoRosto {
  readonly copiar: string;
  readonly copiado: string;
  readonly naoCopiado: string;
  readonly textoDoCurriculo: string;
  /** Sem o PDF no idioma, a opção some (R-12). */
  readonly curriculo?: Curriculo;
  readonly perfis: readonly Perfil[];
}

// Não há nada para acompanhar: o valor muda uma vez só, do HTML gerado para o navegador.
const semAssinatura = () => () => {};

export function Rosto(propriedades: PropriedadesDoRosto) {
  const { copiar, copiado, naoCopiado, textoDoCurriculo, curriculo, perfis } = propriedades;
  // No build e na hidratação vale false; logo depois, true (como no Menu.tsx).
  const montado = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const [resultado, copiarOEmail] = useCopiarEmail();

  return (
    <div className="contato-rosto">
      <ul className="contato-opcoes">
        {montado ? (
          <li className="contato-opcao" data-opcao="copiar">
            <button
              type="button"
              className="botao contato-botao copiar-email-botao"
              onClick={() => void copiarOEmail()}
            >
              {copiar}
            </button>
          </li>
        ) : (
          // Do tamanho do botão que vem: o Contato.css escreve nela o texto dele, sem mostrar.
          <li className="contato-opcao contato-vaga" data-texto={copiar} aria-hidden="true" />
        )}
        {curriculo && (
          <li className="contato-opcao" data-opcao="curriculo">
            <LinkDoCurriculo
              curriculo={curriculo}
              texto={textoDoCurriculo}
              className="botao contato-botao"
            />
          </li>
        )}
        {perfis.map(({ opcao, nome, endereco }) => (
          <li key={opcao} className="contato-opcao" data-opcao={opcao}>
            <a className="botao contato-botao link-externo" href={endereco}>
              {nome}
            </a>
          </li>
        ))}
      </ul>
      <div className="contato-olhos">
        <Olhos cor="topo" />
      </div>
      {montado && <AvisoDoCopiar resultado={resultado} copiado={copiado} naoCopiado={naoCopiado} />}
    </div>
  );
}
