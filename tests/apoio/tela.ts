// O test de todo teste de tela. A guarda, automática, faz o teste falhar com qualquer
// evento securitypolicyviolation, erro no console (inclusive um console.assert que falha) ou
// erro não tratado da página, em qualquer página do contexto (CONSTRAINTS.md, "Servidor dos
// testes de tela"). A única
// exceção é o aviso do navegador sobre o código 404 da própria página não encontrada,
// e só depois de o teste afirmar esse código com paginaNaoEncontrada().
// O teste também falha se abrir outro contexto, fora da guarda, se uma página do site chegar
// sem o cabeçalho da CSP, ou se um documento de topo, de qualquer origem, ficar sem a CSP (um
// setContent, um data: e um file:// também). A única exceção é a página em branco sem conteúdo
// de uma página nova.
// Apagar ou enfraquecer esta guarda é mudança de regra (CONSTRAINTS.md, piso).
// https://playwright.dev/docs/test-fixtures#automatic-fixtures
// https://developer.mozilla.org/en-US/docs/Web/API/SecurityPolicyViolationEvent
import { relative } from 'node:path';
import {
  test as base,
  expect,
  type BrowserContext,
  type ConsoleMessage,
  type Page,
  type Response,
  type TestInfo,
  type WebError,
} from '@playwright/test';
import { ligarAvisos, type Avisos } from './consumir';
import { MARCA_DA_GUARDA } from './relator-da-tela';
import { variavelDoEndereco, type Build } from './servidores-da-tela';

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

// As afirmações da guarda comparam e lançam o erro elas mesmas, sem o expect, que o teste
// também alcança (um expect.extend, por exemplo).
function afirmar(condicao: boolean, mensagem: string): void {
  if (!condicao) throw new Error(mensagem);
}

function afirmarVazio(nome: string, itens: readonly string[]): void {
  afirmar(itens.length === 0, `${nome}:\n  ${itens.join('\n  ')}`);
}

// O aviso do 404 que o teste afirmou vale só na página daquela navegação: cada erro do
// console guarda a página de onde veio.
class AvisosDo404 {
  readonly #porPagina = new Map<Page, Set<string>>();
  readonly #paginaDo = new WeakMap<ErroNoConsole, Page>();

  anotar(erro: ErroNoConsole, pagina: Page | null): void {
    if (pagina) this.#paginaDo.set(erro, pagina);
  }

  liberar(pagina: Page, endereco: string): void {
    const enderecos = this.#porPagina.get(pagina) ?? new Set<string>();
    enderecos.add(endereco);
    this.#porPagina.set(pagina, enderecos);
  }

  restantes(erros: readonly ErroNoConsole[]): string[] {
    return erros.flatMap((erro) => {
      const pagina = this.#paginaDo.get(erro);
      return semOAvisoDo404([erro], (pagina && this.#porPagina.get(pagina)) ?? new Set());
    });
  }
}
Object.freeze(AvisosDo404.prototype);

// A página da navegação que trouxe a resposta, se ela for uma página do contexto. Um objeto
// que só imita a resposta não tem o pedido e fica de fora.
function paginaDaNavegacao(resposta: Response | null, contexto: BrowserContext): Page | undefined {
  try {
    const pedido = resposta?.request();
    if (!pedido?.isNavigationRequest()) return undefined;
    const pagina = pedido.frame().page();
    return contexto.pages().includes(pagina) ? pagina : undefined;
  } catch {
    return undefined;
  }
}

// O que o teste vê da guarda. As listas ficam em campos privados de verdade, e a instância e
// o protótipo ficam congelados. O fim do fixture não passa por aqui: lê as listas da closure.
// O módulo exporta só o tipo; o consumir dos controles fica em tests/apoio/consumir.ts.
class Guarda {
  readonly #contexto: BrowserContext;
  readonly #avisos: Avisos;
  readonly #avisosDo404: AvisosDo404;

  constructor(contexto: BrowserContext, avisos: Avisos, avisosDo404: AvisosDo404) {
    this.#contexto = contexto;
    this.#avisos = avisos;
    this.#avisosDo404 = avisosDo404;
    Object.freeze(this);
  }

  // Cada leitura é uma cópia: um teste que force o tipo e esvazie a lista não esvazia a guarda.
  get violacoes(): readonly string[] {
    return [...this.#avisos.violacoes];
  }

  get console(): readonly ErroNoConsole[] {
    return this.#avisos.console.map(({ texto, endereco }) => ({ texto, endereco }));
  }

  get errosDaPagina(): readonly string[] {
    return [...this.#avisos.errosDaPagina];
  }

  /**
   * Afirma o 404 da página não encontrada e aceita o aviso do navegador sobre ele, só na
   * página daquela navegação.
   */
  paginaNaoEncontrada(resposta: Response | null): void {
    const codigo = resposta?.status();
    afirmar(codigo === 404, `código da página não encontrada: ${codigo}, e não 404`);
    const pagina = paginaDaNavegacao(resposta, this.#contexto);
    afirmar(pagina !== undefined, 'a resposta é a navegação de uma página do contexto');
    if (resposta && pagina) this.#avisosDo404.liberar(pagina, resposta.url());
  }

  /** Os erros do console, menos o aviso do 404 de uma página afirmada como não encontrada. */
  errosNoConsole(): string[] {
    return this.#avisosDo404.restantes(this.#avisos.console);
  }

  /** A ida e volta do fim do fixture, para um teste esperar os avisos antes de afirmar. */
  esperarAvisos(): Promise<void> {
    return esperarAvisos(this.#contexto);
  }
}
Object.freeze(Guarda.prototype);
export type { Guarda };

// O nome da função que a página chama para avisar a guarda.
const AVISO = '__guardaDaTelaViolacao';

// Os controles que abrem outro contexto de propósito, relativos à pasta dos testes: os mesmos
// que o ESLint deixa abrir (eslint.config.mjs, CONTROLES_DOS_REDIRECIONAMENTOS).
const CONTROLES_COM_OUTRO_CONTEXTO = ['seguranca/redirecionamentos.spec.ts'];
// Os controles que desligam a CSP de propósito: os mesmos que o ESLint deixa desligar
// (eslint.config.mjs, CONTROLES_DO_SEM_RASTRO).
const CONTROLES_COM_A_CSP_DESLIGADA = ['seguranca/sem-rastro.spec.ts'];

// O arquivo do teste, relativo à pasta dos testes, como 'tela/guarda.spec.ts'.
function arquivoDoTeste(testInfo: TestInfo): string {
  return relative(testInfo.project.testDir, testInfo.file).split('\\').join('/');
}

// A CSP desligada (bypassCSP), por qualquer caminho: o test.use num apoio, o contextOptions ou
// um contexto trocado. As opções com que o contexto foi criado ficam no _options do
// BrowserContext, que os tipos não declaram: se ele sumir, a guarda falha em todo teste.
function cspDesligada(contexto: BrowserContext): boolean {
  const opcoes = (contexto as unknown as { _options?: { bypassCSP?: boolean } })._options;
  afirmar(typeof opcoes === 'object', 'a guarda da tela não leu as opções do contexto');
  return opcoes?.bypassCSP === true;
}

// Os códigos que o navegador segue quando a resposta traz o Location.
// https://fetch.spec.whatwg.org/#redirect-status
const REDIRECIONAMENTOS = [301, 302, 303, 307, 308];

// Uma resposta que de fato redireciona: um dos cinco códigos, com o cabeçalho Location
// preenchido. Ela não mostra documento nenhum, e o WebKit avisa a resposta dela. No Chromium
// (nas metas) e no WebKit (conferido à mão, com um servidor local), os outros 3xx, como o 300 e
// o 399, não redirecionam e mostram o corpo; o Chromium também mostra o corpo com o Location
// vazio. O Firefox não foi conferido: se ele seguir um desses, a guarda o acusa mesmo assim.
function redireciona(resposta: Response): boolean {
  const destino = resposta.headers()['location'] ?? '';
  return REDIRECIONAMENTOS.includes(resposta.status()) && destino !== '';
}

// As origens dos dois builds que a preparação global serve (tests/apoio/servidores-da-tela.ts).
function origensDoSite(): string[] {
  return (['previa', 'producao'] as Build[]).flatMap((build) => {
    const endereco = process.env[variavelDoEndereco(build)];
    return endereco ? [new URL(endereco).origin] : [];
  });
}

export const test = base.extend<{ guarda: Guarda }>({
  guarda: [
    async ({ context }, use, testInfo) => {
      const arquivo = arquivoDoTeste(testInfo);
      // Sem as origens, a conferência da CSP nas páginas do site não teria o que conferir.
      const site = origensDoSite();
      afirmar(
        site.length > 0,
        `a guarda da tela não tem as origens do site (${variavelDoEndereco('previa')}, ${variavelDoEndereco('producao')}): rode os testes de tela pelo playwright.config.ts, com a preparação global`,
      );
      if (!CONTROLES_COM_A_CSP_DESLIGADA.includes(arquivo))
        afirmar(
          !cspDesligada(context),
          `a CSP do contexto está desligada (bypassCSP) fora de ${CONTROLES_COM_A_CSP_DESLIGADA.join(', ')}`,
        );
      const avisos: Avisos = { violacoes: [], console: [], errosDaPagina: [] };
      const avisosDo404 = new AvisosDo404();
      const semCsp: string[] = [];
      const documentosSemCsp: string[] = [];
      await context.exposeBinding(AVISO, (_origem, tipo: string, texto: string) => {
        if (tipo === 'erro') avisos.errosDaPagina.push(texto);
        else if (tipo === 'documento') documentosSemCsp.push(texto);
        else avisos.violacoes.push(texto);
      });
      // Uma página aberta antes da guarda teria o documento atual sem o script.
      afirmar(context.pages().length === 0, 'a guarda da tela começou depois de uma página');
      // O primeiro script de cada documento do contexto, antes de qualquer script da página.
      // - No window e na captura, os ouvintes da guarda são os primeiros a receber o evento:
      //   um stopPropagation de outro ouvinte não os esconde.
      // - O aviso, o console.error e o setTimeout ficam guardados aqui: a página que troca o
      //   aviso faz um erro no console. O console.error, o console.assert e o window.console
      //   ficam travados (nem graváveis, nem configuráveis): a página não os troca por
      //   atribuição nem por defineProperty.
      // - Um erro ou uma rejeição que a página cancela (preventDefault) não chega ao weberror:
      //   o script avisa a guarda depois do evento.
      await context.addInitScript((aviso) => {
        const janela = window as unknown as Record<string, unknown>;
        const avisar = janela[aviso];
        const erroNoConsole = console.error.bind(console);
        const depois = setTimeout;
        const travar = (alvo: object, nome: string) =>
          Object.defineProperty(alvo, nome, {
            value: Reflect.get(alvo, nome),
            writable: false,
            configurable: false,
          });
        try {
          travar(console, 'error');
          travar(console, 'assert');
          travar(window, 'console');
        } catch (erro) {
          erroNoConsole(`a guarda da tela não travou o console da página: ${String(erro)}`);
        }
        const enviar = (tipo: 'violacao' | 'erro' | 'documento', texto: string) => {
          if (typeof avisar !== 'function') {
            erroNoConsole(`a guarda da tela não achou o aviso dela: ${texto}`);
            return;
          }
          if (janela[aviso] !== avisar) erroNoConsole('a página trocou o aviso da guarda da tela');
          (avisar as (tipo: string, texto: string) => void)(tipo, texto);
        };
        if (typeof avisar !== 'function') erroNoConsole('a guarda da tela não achou o aviso dela');
        window.addEventListener(
          'securitypolicyviolation',
          (evento) => {
            enviar(
              'violacao',
              `${evento.effectiveDirective} bloqueou ${evento.blockedURI || '(em linha)'} em ${evento.documentURI}`,
            );
          },
          { capture: true },
        );
        const aoCancelar = (evento: Event, texto: () => string) => {
          depois(() => {
            if (evento.defaultPrevented) enviar('erro', `cancelado pela página: ${texto()}`);
          }, 0);
        };
        window.addEventListener(
          'error',
          (evento) => {
            if (evento instanceof ErrorEvent)
              aoCancelar(evento, () =>
                evento.error instanceof Error ? evento.error.message : evento.message,
              );
          },
          { capture: true },
        );
        window.addEventListener(
          'unhandledrejection',
          (evento) => {
            aoCancelar(evento, () =>
              evento.reason instanceof Error ? evento.reason.message : String(evento.reason),
            );
          },
          { capture: true },
        );
        // Um documento de topo fora do http(s), como o data:, o file:// ou a página em branco com o
        // conteúdo de um setContent, não tem a CSP do site: avisa a guarda quando ganha conteúdo.
        // Só a página em branco sem conteúdo (html, head e body) fica de fora; a página de erro do
        // Chromium, depois de uma navegação bloqueada, também não tem conteúdo.
        if (window === window.top && !/^https?:$/.test(location.protocol)) {
          let avisado = false;
          const conferir = () => {
            const vazio =
              document.querySelectorAll('*').length <= 3 &&
              (document.documentElement?.textContent ?? '') === '';
            if (avisado || vazio) return;
            avisado = true;
            enviar('documento', location.href);
          };
          const vigiados = new WeakSet<Document>();
          const vigiar = () => {
            if (vigiados.has(document)) return;
            vigiados.add(document);
            new MutationObserver(conferir).observe(document, {
              childList: true,
              subtree: true,
              characterData: true,
            });
            conferir();
          };
          vigiar();
          // No Chromium, a janela aberta por window.open('') troca o documento em que este script
          // rodou por outro, na mesma janela, sem rodar o script de novo. O load da janela chega
          // depois da troca e antes de a página escrever nela: vigia o documento novo.
          window.addEventListener('load', vigiar, { capture: true });
        }
      }, AVISO);
      const outrosContextos = new Set<BrowserContext>();
      const ouvintes = {
        console: (mensagem: ConsoleMessage) => {
          // Um console.assert que falha também é um erro.
          if (mensagem.type() !== 'error' && mensagem.type() !== 'assert') return;
          const erro = { texto: mensagem.text(), endereco: mensagem.location().url };
          avisosDo404.anotar(erro, mensagem.page());
          avisos.console.push(erro);
        },
        weberror: (erro: WebError) => {
          avisos.errosDaPagina.push(erro.error().message);
        },
        // Um documento sem a CSP: um route que tira o cabeçalho esconde as violações. Conta cada
        // documento do site, em qualquer frame, e cada documento de topo, de qualquer origem.
        response: (resposta: Response) => {
          const pedido = resposta.request();
          if (pedido.resourceType() !== 'document' || redireciona(resposta)) return;
          if (resposta.headers()['content-security-policy'] !== undefined) return;
          const documento = `${resposta.status()} ${resposta.url()}`;
          if (site.includes(new URL(resposta.url()).origin)) semCsp.push(documento);
          else if (pedido.frame().parentFrame() === null) documentosSemCsp.push(documento);
        },
        // Outro contexto do mesmo navegador, mesmo que o teste o feche antes do fim.
        context: (contexto: BrowserContext) => {
          if (contexto !== context) outrosContextos.add(contexto);
        },
      };
      context.on('console', ouvintes.console);
      context.on('weberror', ouvintes.weberror);
      context.on('response', ouvintes.response);
      const navegador = context.browser();
      navegador?.on('context', ouvintes.context);

      const guarda = new Guarda(context, avisos, avisosDo404);
      ligarAvisos(guarda, avisos, arquivo);
      await use(guarda);

      // Daqui em diante, só a closure: o teste não alcança estas listas nem estas funções.
      await esperarAvisos(context);
      navegador?.off('context', ouvintes.context);
      for (const contexto of navegador?.contexts() ?? [])
        if (contexto !== context) outrosContextos.add(contexto);
      // Os ouvintes da guarda continuam lá. O BrowserContext é um EventEmitter na execução, mas
      // os tipos não declaram o listeners(): se ele sumir, este fim quebra em todo teste.
      const emissor = context as unknown as Pick<NodeJS.EventEmitter, 'listeners'>;
      for (const evento of ['console', 'weberror', 'response'] as const)
        afirmar(
          emissor.listeners(evento).includes(ouvintes[evento]),
          `ouvinte da guarda em ${evento}`,
        );
      if (!CONTROLES_COM_OUTRO_CONTEXTO.includes(arquivo))
        afirmar(outrosContextos.size === 0, `contextos fora da guarda: ${outrosContextos.size}`);
      afirmarVazio('páginas do site sem a CSP', semCsp);
      afirmarVazio('documentos de topo sem a CSP', documentosSemCsp);
      afirmarVazio('violações da CSP', avisos.violacoes);
      afirmarVazio('erros no console', avisosDo404.restantes(avisos.console));
      afirmarVazio('erros da página', avisos.errosDaPagina);
      // Só depois das afirmações: o relator da tela reprova o teste de tela sem esta marca.
      testInfo.annotations.push({ ...MARCA_DA_GUARDA });
    },
    { auto: true },
  ],
});
