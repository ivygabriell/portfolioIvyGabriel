// Ilha de prova: só aparece depois que o JavaScript carrega, e responde ao clique.
import { useState, useSyncExternalStore } from 'react';

// Não há nada para acompanhar: o valor muda uma vez só, do HTML gerado para o navegador.
const semAssinatura = () => () => {};

export function IlhaDeProva() {
  // No build e na hidratação vale o terceiro argumento (false); logo depois, o segundo.
  // https://react.dev/reference/react/useSyncExternalStore#adding-support-for-server-rendering
  const carregou = useSyncExternalStore(
    semAssinatura,
    () => true,
    () => false,
  );
  const [cliques, setCliques] = useState(0);

  if (!carregou) return null;
  return (
    <>
      <button type="button" onClick={() => setCliques(cliques + 1)}>
        Ilha de prova
      </button>
      <p role="status">Cliques: {cliques}</p>
    </>
  );
}
