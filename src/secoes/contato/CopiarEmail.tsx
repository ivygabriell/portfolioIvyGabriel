// O copiar do e-mail (R-06): o que acontece no clique, e o aviso que conta como foi.
import { useEffect, useRef, useState } from 'react';

export type Resultado = 'copiado' | 'nao-copiado';

/** O id do link com o e-mail: a ilha o lê do HTML da página, sem levar outra cópia dele. */
export const EMAIL = 'contato-email';

// Quanto o aviso fica na tela, em ms. O do erro diz o que fazer, e pede mais tempo de leitura.
const DURACAO: Readonly<Record<Resultado, number>> = { copiado: 2600, 'nao-copiado': 8000 };

/** O resultado da última cópia, enquanto o aviso está na tela, e o que o botão faz. */
export function useCopiarEmail(): [Resultado | undefined, () => Promise<void>] {
  const [resultado, setResultado] = useState<Resultado>();
  const ultimoClique = useRef(0);

  useEffect(() => {
    if (!resultado) return;
    const espera = setTimeout(() => setResultado(undefined), DURACAO[resultado]);
    return () => clearTimeout(espera);
  }, [resultado]);

  async function copiar() {
    ultimoClique.current += 1;
    const clique = ultimoClique.current;
    // A mensagem sai antes de voltar: assim o leitor de tela a anuncia também na segunda vez.
    setResultado(undefined);
    const email = document.getElementById(EMAIL) as HTMLElement;
    let copiou = true;
    try {
      // Sem HTTPS, ou num navegador antigo, o clipboard não existe: é um erro como o da permissão.
      // https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
      await navigator.clipboard.writeText(email.textContent);
    } catch {
      copiou = false;
    }
    // A resposta pode vir na hora: espera a região ficar vazia na página antes da mensagem nova.
    await new Promise((pronto) => setTimeout(pronto));
    // Um clique mais novo já responde por ele: a resposta atrasada de um antigo não conta.
    if (clique !== ultimoClique.current) return;
    if (!copiou) getSelection()?.selectAllChildren(email);
    setResultado(copiou ? 'copiado' : 'nao-copiado');
  }

  return [resultado, copiar];
}

interface PropriedadesDoAviso {
  resultado: Resultado | undefined;
  copiado: string;
  naoCopiado: string;
}

/** A região existe antes da mensagem: o leitor de tela só anuncia o que muda dentro dela. */
export function AvisoDoCopiar({ resultado, copiado, naoCopiado }: PropriedadesDoAviso) {
  return (
    <p role="status" className="copiar-email-aviso" data-resultado={resultado}>
      {resultado === 'copiado' && copiado}
      {resultado === 'nao-copiado' && naoCopiado}
    </p>
  );
}
