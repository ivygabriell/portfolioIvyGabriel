// O test de todo teste de tela. A guarda, automática, faz o teste falhar com qualquer
// evento securitypolicyviolation, erro no console ou erro não tratado da página, em
// qualquer página do contexto (CONSTRAINTS.md, "Servidor dos testes de tela"). A única
// exceção é o aviso do navegador sobre o código 404 da própria página não encontrada,
// e só depois de o teste afirmar esse código com paginaNaoEncontrada().
// Apagar ou enfraquecer esta guarda é mudança de regra (CONSTRAINTS.md, piso).
// https://playwright.dev/docs/test-fixtures#automatic-fixtures
// https://developer.mozilla.org/en-US/docs/Web/API/SecurityPolicyViolationEvent
import { test as base, expect, type Response } from '@playwright/test';

export { expect };

interface ErroNoConsole {
  texto: string;
  endereco: string;
}

export class Guarda {
  readonly violacoes: string[] = [];
  readonly console: ErroNoConsole[] = [];
  readonly errosDaPagina: string[] = [];
  private readonly paginas404 = new Set<string>();

  /** Afirma o 404 da página não encontrada e aceita o aviso do navegador sobre ele. */
  paginaNaoEncontrada(resposta: Response | null): void {
    expect(resposta?.status(), 'código da página não encontrada').toBe(404);
    if (resposta) this.paginas404.add(resposta.url());
  }

  /** Os erros do console, menos o aviso do 404 de uma página afirmada como não encontrada. */
  errosNoConsole(): string[] {
    return this.console
      .filter(({ texto, endereco }) => !(this.paginas404.has(endereco) && /\b404\b/.test(texto)))
      .map(({ texto, endereco }) => `${texto} (${endereco})`);
  }

  /** Só para os controles positivos da própria guarda (tests/tela/guarda.spec.ts). */
  esvaziar(): void {
    this.violacoes.length = 0;
    this.console.length = 0;
    this.errosDaPagina.length = 0;
  }
}

// O nome da função que a página chama para avisar a guarda.
const AVISO = '__guardaDaTelaViolacao';

export const test = base.extend<{ guarda: Guarda }>({
  guarda: [
    async ({ context }, use) => {
      const guarda = new Guarda();
      await context.exposeBinding(AVISO, (_origem, texto: string) => {
        guarda.violacoes.push(texto);
      });
      // Roda antes de qualquer script da página, em cada documento do contexto.
      await context.addInitScript((aviso) => {
        document.addEventListener('securitypolicyviolation', (evento) => {
          const avisar = (window as unknown as Record<string, (texto: string) => void>)[aviso];
          avisar?.(
            `${evento.effectiveDirective} bloqueou ${evento.blockedURI || '(em linha)'} em ${evento.documentURI}`,
          );
        });
      }, AVISO);
      context.on('console', (mensagem) => {
        if (mensagem.type() === 'error')
          guarda.console.push({ texto: mensagem.text(), endereco: mensagem.location().url });
      });
      context.on('weberror', (erro) => {
        guarda.errosDaPagina.push(erro.error().message);
      });

      await use(guarda);

      expect(guarda.violacoes, 'violações da CSP').toEqual([]);
      expect(guarda.errosNoConsole(), 'erros no console').toEqual([]);
      expect(guarda.errosDaPagina, 'erros da página').toEqual([]);
    },
    { auto: true },
  ],
});
