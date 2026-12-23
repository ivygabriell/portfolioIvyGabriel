// A ilha "Copiar e-mail" (R-06). O botão só existe com JavaScript: no HTML gerado, o lugar dela
// está vazio, e o link mailto: ao lado funciona sozinho.
import { useState } from 'react';

export interface PropriedadesDoCopiarEmail {
  readonly copiar: string;
  readonly copiado: string;
  readonly naoCopiado: string;
}

/** O id do link com o e-mail: a ilha o lê do HTML da página, sem levar outra cópia dele. */
export const EMAIL = 'contato-email';

export function CopiarEmail({ copiar, copiado, naoCopiado }: PropriedadesDoCopiarEmail) {
  const [resultado, setResultado] = useState<'copiado' | 'nao-copiado'>();

  async function aoClicar() {
    // A mensagem sai antes de voltar: assim o leitor de tela a anuncia também na segunda vez.
    setResultado(undefined);
    const email = document.getElementById(EMAIL) as HTMLElement;
    try {
      // Sem HTTPS, ou num navegador antigo, o clipboard não existe: é um erro como o da permissão.
      // https://developer.mozilla.org/en-US/docs/Web/API/Clipboard/writeText
      await navigator.clipboard.writeText(email.textContent);
      setResultado('copiado');
    } catch {
      getSelection()?.selectAllChildren(email);
      setResultado('nao-copiado');
    }
  }

  return (
    <>
      <button type="button" className="botao copiar-email-botao" onClick={() => void aoClicar()}>
        {copiar}
      </button>
      {/* A região existe antes da mensagem: o leitor de tela só anuncia o que muda dentro dela. */}
      <p role="status" className="copiar-email-mensagem" data-resultado={resultado}>
        {resultado === 'copiado' && (
          <>
            <svg className="copiar-email-selo" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="11" />
              <path d="M8 12l3 3 5-6" />
            </svg>
            {copiado}
          </>
        )}
        {resultado === 'nao-copiado' && naoCopiado}
      </p>
    </>
  );
}
