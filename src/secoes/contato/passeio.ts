// Qual opção do contato está ligada: é ela que dá a cor à seção. Enquanto ninguém mexe, a cor
// passeia por todas, uma vez só. Depois, fica a última que a pessoa olhou.
import { useEffect, useState, type RefObject } from 'react';

export type Opcao = 'copiar' | 'curriculo' | 'linkedin' | 'github';

// A opção ligada ao abrir, e onde o passeio termina.
const PRIMEIRA: Opcao = 'copiar';
// Quanto o passeio fica em cada opção, em ms.
const PASSO = 2600;

// Com a rede lenta, a pessoa pode chegar a uma opção antes da ilha: a cor dela continua.
function aoMontar(): Opcao {
  if (typeof document === 'undefined') return PRIMEIRA;
  const focada = document.activeElement?.closest<HTMLElement>('[data-opcao]');
  return (focada?.dataset.opcao as Opcao | undefined) ?? PRIMEIRA;
}

const secaoDe = (cena: RefObject<Element | null>) => cena.current?.closest('section');

export function useOpcaoLigada(
  cena: RefObject<Element | null>,
  anima: boolean,
  opcoes: readonly Opcao[],
): [Opcao, (opcao: Opcao) => void] {
  const [ligada, setLigada] = useState(aoMontar);
  const [passeia, setPasseia] = useState(true);
  const proxima = opcoes[opcoes.indexOf(ligada) + 1] ?? PRIMEIRA;

  // O primeiro gesto em qualquer lugar da seção acaba com o passeio, e ele não volta.
  useEffect(() => {
    const secao = secaoDe(cena);
    const parar = () => setPasseia(false);
    const gestos = ['pointermove', 'pointerdown', 'focusin'] as const;
    for (const gesto of gestos) secao?.addEventListener(gesto, parar, { passive: true });
    return () => {
      for (const gesto of gestos) secao?.removeEventListener(gesto, parar);
    };
  }, [cena]);

  useEffect(() => {
    if (!anima || !passeia) return;
    const passo = setTimeout(() => {
      // Quem chegou pelo link do menu já tinha o foco no título antes de haver ouvinte.
      const jaChegou = secaoDe(cena)?.contains(document.activeElement);
      if (!jaChegou) setLigada(proxima);
      if (jaChegou || proxima === PRIMEIRA) setPasseia(false);
    }, PASSO);
    return () => clearTimeout(passo);
  }, [cena, anima, passeia, proxima]);

  const ligar = (opcao: Opcao) => {
    setPasseia(false);
    setLigada(opcao);
  };
  return [ligada, ligar];
}
