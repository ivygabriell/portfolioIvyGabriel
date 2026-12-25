// Quando uma seção pode se mexer (R-36): na tela, com a aba à vista e sem o pedido de menos
// movimento. Fora disso ela para, e continua respondendo às escolhas de quem visita.
import { useEffect, useState, useSyncExternalStore, type RefObject } from 'react';

const MENOS_MOVIMENTO = '(prefers-reduced-motion: reduce)';

function assinarAPreferencia(avisar: () => void): () => void {
  const preferencia = matchMedia(MENOS_MOVIMENTO);
  preferencia.addEventListener('change', avisar);
  return () => preferencia.removeEventListener('change', avisar);
}

function useNaTela(secao: RefObject<Element | null>): boolean {
  const [aVista, setAVista] = useState(false);
  useEffect(() => {
    if (!secao.current) return;
    let naTela = false;
    const conferir = () => setAVista(naTela && !document.hidden);
    const vigia = new IntersectionObserver((entradas) => {
      naTela = entradas.at(-1)?.isIntersecting ?? false;
      conferir();
    });
    vigia.observe(secao.current);
    document.addEventListener('visibilitychange', conferir);
    return () => {
      vigia.disconnect();
      document.removeEventListener('visibilitychange', conferir);
    };
  }, [secao]);
  return aVista;
}

export function useMovimento(secao: RefObject<Element | null>): boolean {
  const aVista = useNaTela(secao);
  // No build e na hidratação vale o terceiro argumento: parada, como no HTML.
  const menosMovimento = useSyncExternalStore(
    assinarAPreferencia,
    () => matchMedia(MENOS_MOVIMENTO).matches,
    () => true,
  );
  return aVista && !menosMovimento;
}
