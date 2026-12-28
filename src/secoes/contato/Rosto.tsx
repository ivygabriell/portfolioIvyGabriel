// As opções do contato e os olhos (R-06 e R-12). Sem JavaScript, as opções são links, e no lugar do
// copiar fica uma vaga. Com a ilha montada, o copiar entra na vaga, os olhos acompanham quem
// visita, e a opção ligada dá a cor à seção (Contato.css).
import { useLayoutEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Olhos } from '../../bots/Bot';
import { useOlhos } from '../../bots/olhos';
import type { Curriculo } from '../../conteudo/curriculo';
import { useMovimento } from '../../ilhas/movimento';
import { LinkDoCurriculo } from '../../paginas/LinkDoCurriculo';
import { AvisoDoCopiar, useCopiarEmail } from './CopiarEmail';
import { useOpcaoLigada, type Opcao } from './passeio';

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

/** O mesmo foco que, no Contato.css, leva a seção ao lugar na hora. */
const FOCO_QUE_DISPENSA_A_SUBIDA = ':focus-visible, #contato:focus';

export function Rosto(propriedades: PropriedadesDoRosto) {
  const { copiar, copiado, naoCopiado, textoDoCurriculo, curriculo, perfis } = propriedades;
  // No build e na hidratação vale false; logo depois, true (como no Menu.tsx).
  const montado = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const [resultado, copiarOEmail] = useCopiarEmail();

  const opcoes: { opcao: Opcao; controle: ReactNode }[] = [];
  if (montado)
    opcoes.push({
      opcao: 'copiar',
      controle: (
        <button
          type="button"
          className="botao contato-botao copiar-email-botao"
          onClick={() => void copiarOEmail()}
        >
          {copiar}
        </button>
      ),
    });
  if (curriculo)
    opcoes.push({
      opcao: 'curriculo',
      controle: (
        <LinkDoCurriculo
          curriculo={curriculo}
          texto={textoDoCurriculo}
          className="botao contato-botao"
        />
      ),
    });
  for (const { opcao, nome, endereco } of perfis)
    opcoes.push({
      opcao,
      controle: (
        <a className="botao contato-botao link-externo" href={endereco}>
          {nome}
        </a>
      ),
    });

  const rosto = useRef<HTMLDivElement>(null);
  const daLigada = useRef<HTMLLIElement>(null);
  const anima = useMovimento(rosto);
  const [ligada, ligar] = useOpcaoLigada(
    rosto,
    anima,
    opcoes.map(({ opcao }) => opcao),
  );
  // Sem ninguém na página, os olhos vão para a opção ligada. O limite os deixa abaixo das opções.
  useOlhos(rosto, anima, daLigada, { limiteVertical: 60 });
  // A seção sobe uma vez só, assim que a beira dela aparece. Para isso, quem se observa é ela
  // inteira, e não só as opções: o layout effect a acha antes de o useMovimento olhar para a ref.
  const secao = useRef<HTMLElement>(null);
  const [subida, setSubida] = useState<'espera' | 'sobe' | 'acabou'>('espera');
  useLayoutEffect(() => {
    const inteira = rosto.current?.closest('section') ?? null;
    secao.current = inteira;
    const acabar = ({ animationName }: AnimationEvent) => {
      if (animationName === 'contato-sobe') setSubida('acabou');
    };
    inteira?.addEventListener('animationend', acabar);
    return () => inteira?.removeEventListener('animationend', acabar);
  }, []);
  const chegou = useMovimento(secao);
  if (chegou && subida === 'espera') setSubida('sobe');
  // Quem chega pelo menu ou pelo teclado traz o foco antes da subida: o Contato.css já a começa no
  // fim, e o Chromium pode não avisar que ela acabou.
  useLayoutEffect(() => {
    if (subida === 'sobe' && secao.current?.querySelector(FOCO_QUE_DISPENSA_A_SUBIDA))
      setSubida('acabou');
  }, [subida]);

  return (
    <div ref={rosto} className="contato-rosto" data-sobe={subida === 'sobe' || undefined}>
      <ul className="contato-opcoes">
        {/* Do tamanho do botão que vem: o Contato.css escreve nela o texto dele, sem mostrar. */}
        {!montado && (
          <li className="contato-opcao contato-vaga" data-texto={copiar} aria-hidden="true" />
        )}
        {opcoes.map(({ opcao, controle }) => (
          // O data-ligada só existe com a ilha montada: sem ela, o CSS segue o ponteiro e o foco.
          <li
            key={opcao}
            ref={opcao === ligada ? daLigada : undefined}
            className="contato-opcao"
            data-opcao={opcao}
            data-ligada={montado ? opcao === ligada : undefined}
            onPointerEnter={() => ligar(opcao)}
            onFocus={() => ligar(opcao)}
          >
            {controle}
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
