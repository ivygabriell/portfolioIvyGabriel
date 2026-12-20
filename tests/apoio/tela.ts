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
  type ConsoleMessage,
  type Page,
  type Response,
  type WebError,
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

// As listas que só a guarda escreve. O teste as lê pela Guarda, em cópias.
interface Avisos {
  violacoes: string[];
  console: ErroNoConsole[];
  errosDaPagina: string[];
}

/**
 * Uma ida e volta em cada página aberta do contexto: o que a página avisou antes dela
 * (inclusive num setTimeout(0) da última ação) chega à guarda antes das afirmações.
 */
async function esperarAvisos(contexto: BrowserContext): Promise<void> {
  const idaEVolta = (pagina: Page) =>
    pagina.evaluate(
      () =>
        new Promise<void>((pronto) => {
          setTimeout(() => requestAnimationFrame(() => setTimeout(() => pronto(), 0)), 0);
        }),
    );
  for (const pagina of contexto.pages()) {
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

// O que o teste vê da guarda. As listas ficam em campos privados de verdade, e a instância e
// o protótipo ficam congelados. O fim do fixture não passa por aqui: lê as listas da closure.
export class Guarda {
  readonly #contexto: BrowserContext;
  readonly #avisos: Avisos;
  readonly #paginas404: Set<string>;

  constructor(contexto: BrowserContext, avisos: Avisos, paginas404: Set<string>) {
    this.#contexto = contexto;
    this.#avisos = avisos;
    this.#paginas404 = paginas404;
    Object.freeze(this);
  }

  // Cada leitura é uma cópia: um teste que force o tipo e esvazie a lista não esvazia a guarda.
  get violacoes(): readonly string[] {
    return [...this.#avisos.violacoes];
  }

  get console(): readonly ErroNoConsole[] {
    return this.#avisos.console.map((erro) => ({ ...erro }));
  }

  get errosDaPagina(): readonly string[] {
    return [...this.#avisos.errosDaPagina];
  }

  /** Afirma o 404 da página não encontrada e aceita o aviso do navegador sobre ele. */
  paginaNaoEncontrada(resposta: Response | null): void {
    expect(resposta?.status(), 'código da página não encontrada').toBe(404);
    if (resposta) this.#paginas404.add(resposta.url());
  }

  /** Os erros do console, menos o aviso do 404 de uma página afirmada como não encontrada. */
  errosNoConsole(): string[] {
    return semOAvisoDo404(this.#avisos.console, this.#paginas404);
  }

  /** A ida e volta do fim do fixture, para um teste esperar os avisos antes de afirmar. */
  esperarAvisos(): Promise<void> {
    return esperarAvisos(this.#contexto);
  }

  /**
   * Só para os controles positivos: afirma que há pelo menos um aviso do tipo que
   * casa com o padrão e retira só esses. O resto continua e faz o teste falhar.
   */
  consumir(tipo: 'violacoes' | 'console' | 'errosDaPagina', padrao: RegExp): void {
    const lista: Array<string | ErroNoConsole> = this.#avisos[tipo];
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
Object.freeze(Guarda.prototype);

// O nome da função que a página chama para avisar a guarda.
const AVISO = '__guardaDaTelaViolacao';

export const test = base.extend<{ guarda: Guarda }>({
  guarda: [
    async ({ context }, use) => {
      const avisos: Avisos = { violacoes: [], console: [], errosDaPagina: [] };
      const paginas404 = new Set<string>();
      await context.exposeBinding(AVISO, (_origem, texto: string) => {
        avisos.violacoes.push(texto);
      });
      // O primeiro script de cada documento do contexto, antes de qualquer script da página.
      // No window e na captura, o ouvinte da guarda é o primeiro a receber o evento: um
      // stopPropagation de outro ouvinte não o esconde.
      await context.addInitScript((aviso) => {
        window.addEventListener(
          'securitypolicyviolation',
          (evento) => {
            const avisar = (window as unknown as Record<string, (texto: string) => void>)[aviso];
            avisar?.(
              `${evento.effectiveDirective} bloqueou ${evento.blockedURI || '(em linha)'} em ${evento.documentURI}`,
            );
          },
          { capture: true },
        );
      }, AVISO);
      const ouvintes = {
        console: (mensagem: ConsoleMessage) => {
          if (mensagem.type() === 'error')
            avisos.console.push({ texto: mensagem.text(), endereco: mensagem.location().url });
        },
        weberror: (erro: WebError) => {
          avisos.errosDaPagina.push(erro.error().message);
        },
      };
      context.on('console', ouvintes.console);
      context.on('weberror', ouvintes.weberror);

      await use(new Guarda(context, avisos, paginas404));

      // Daqui em diante, só a closure: o teste não alcança estas listas nem estas funções.
      await esperarAvisos(context);
      // Os ouvintes da guarda continuam lá. O BrowserContext é um EventEmitter na execução, mas
      // os tipos não declaram o listeners(): se ele sumir, este fim quebra em todo teste.
      const emissor = context as unknown as Pick<NodeJS.EventEmitter, 'listeners'>;
      expect(emissor.listeners('console'), 'ouvinte da guarda em console').toContain(
        ouvintes.console,
      );
      expect(emissor.listeners('weberror'), 'ouvinte da guarda em weberror').toContain(
        ouvintes.weberror,
      );
      expect(avisos.violacoes, 'violações da CSP').toEqual([]);
      expect(semOAvisoDo404(avisos.console, paginas404), 'erros no console').toEqual([]);
      expect(avisos.errosDaPagina, 'erros da página').toEqual([]);
    },
    { auto: true },
  ],
});
