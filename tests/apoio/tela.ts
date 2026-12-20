// O test de todo teste de tela. A guarda, automática, faz o teste falhar com qualquer
// evento securitypolicyviolation, erro no console ou erro não tratado da página, em
// qualquer página do contexto (CONSTRAINTS.md, "Servidor dos testes de tela"). A única
// exceção é o aviso do navegador sobre o código 404 da própria página não encontrada,
// e só depois de o teste afirmar esse código com paginaNaoEncontrada().
// Apagar ou enfraquecer esta guarda é mudança de regra (CONSTRAINTS.md, piso).
// https://playwright.dev/docs/test-fixtures#automatic-fixtures
// https://developer.mozilla.org/en-US/docs/Web/API/SecurityPolicyViolationEvent
import {
  test as base,
  expect,
  type BrowserContext,
  type Page,
  type Response,
} from '@playwright/test';

export { expect };

export interface ErroNoConsole {
  texto: string;
  endereco: string;
}

// O aviso que o navegador escreve no console quando a página responde 404.
const AVISO_DO_404 = /^Failed to load resource: .*\b404\b/;

/** Os erros do console, menos o aviso do 404 das páginas afirmadas como não encontradas. */
export function semOAvisoDo404(
  erros: readonly ErroNoConsole[],
  paginas404: ReadonlySet<string>,
): string[] {
  return erros
    .filter(({ texto, endereco }) => !(paginas404.has(endereco) && AVISO_DO_404.test(texto)))
    .map(({ texto, endereco }) => `${texto} (${endereco})`);
}

// As listas que só a guarda escreve: o teste as lê pela Guarda, só para leitura.
interface Avisos {
  violacoes: string[];
  console: ErroNoConsole[];
  errosDaPagina: string[];
}

export class Guarda {
  private readonly paginas404 = new Set<string>();

  constructor(
    private readonly contexto: BrowserContext,
    private readonly avisos: Avisos,
  ) {}

  // Cada leitura é uma cópia: um teste que force o tipo e esvazie a lista não esvazia a guarda.
  get violacoes(): readonly string[] {
    return [...this.avisos.violacoes];
  }

  get console(): readonly ErroNoConsole[] {
    return this.avisos.console.map((erro) => ({ ...erro }));
  }

  get errosDaPagina(): readonly string[] {
    return [...this.avisos.errosDaPagina];
  }

  /** Afirma o 404 da página não encontrada e aceita o aviso do navegador sobre ele. */
  paginaNaoEncontrada(resposta: Response | null): void {
    expect(resposta?.status(), 'código da página não encontrada').toBe(404);
    if (resposta) this.paginas404.add(resposta.url());
  }

  /** Os erros do console, menos o aviso do 404 de uma página afirmada como não encontrada. */
  errosNoConsole(): string[] {
    return semOAvisoDo404(this.avisos.console, this.paginas404);
  }

  /**
   * Uma ida e volta em cada página aberta do contexto: o que a página avisou antes dela
   * (inclusive num setTimeout(0) da última ação) chega à guarda antes das afirmações.
   */
  async esperarAvisos(): Promise<void> {
    const idaEVolta = (pagina: Page) =>
      pagina.evaluate(
        () =>
          new Promise<void>((pronto) => {
            setTimeout(() => requestAnimationFrame(() => setTimeout(() => pronto(), 0)), 0);
          }),
      );
    for (const pagina of this.contexto.pages()) {
      try {
        await idaEVolta(pagina);
      } catch (primeira) {
        // Uma página fechada não avisa mais nada. Uma navegação no meio (como a página de
        // erro de um pedido bloqueado) troca o documento: espera carregar e tenta uma vez.
        if (pagina.isClosed()) continue;
        try {
          await pagina.waitForLoadState();
          await idaEVolta(pagina);
        } catch (erro) {
          if (!pagina.isClosed())
            throw new Error(`a guarda não conseguiu esperar os avisos de ${pagina.url()}`, {
              cause: new AggregateError([primeira, erro]),
            });
        }
      }
    }
  }

  /**
   * Só para os controles positivos: afirma que há pelo menos um aviso do tipo que
   * casa com o padrão e retira só esses. O resto continua e faz o teste falhar.
   */
  consumir(tipo: 'violacoes' | 'console' | 'errosDaPagina', padrao: RegExp): void {
    const lista: Array<string | ErroNoConsole> = this.avisos[tipo];
    // Um erro do console casa pelo texto seguido do endereço, como em errosNoConsole().
    const texto = (item: string | ErroNoConsole) =>
      typeof item === 'string' ? item : `${item.texto} (${item.endereco})`;
    const restantes = lista.filter((item) => !padrao.test(texto(item)));
    expect(
      lista.length - restantes.length,
      `avisos em ${tipo} que casam com ${padrao}`,
    ).toBeGreaterThan(0);
    lista.splice(0, lista.length, ...restantes);
  }
}

// O nome da função que a página chama para avisar a guarda.
const AVISO = '__guardaDaTelaViolacao';

export const test = base.extend<{ guarda: Guarda }>({
  guarda: [
    async ({ context }, use) => {
      const avisos: Avisos = { violacoes: [], console: [], errosDaPagina: [] };
      const guarda = new Guarda(context, avisos);
      await context.exposeBinding(AVISO, (_origem, texto: string) => {
        avisos.violacoes.push(texto);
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
          avisos.console.push({ texto: mensagem.text(), endereco: mensagem.location().url });
      });
      context.on('weberror', (erro) => {
        avisos.errosDaPagina.push(erro.error().message);
      });

      await use(guarda);

      await guarda.esperarAvisos();
      expect(guarda.violacoes, 'violações da CSP').toEqual([]);
      expect(guarda.errosNoConsole(), 'erros no console').toEqual([]);
      expect(guarda.errosDaPagina, 'erros da página').toEqual([]);
    },
    { auto: true },
  ],
});
