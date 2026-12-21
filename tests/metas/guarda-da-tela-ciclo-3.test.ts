// Rodada final das revisões do PR #91 (issue #82): as formas que ainda tiravam um teste da
// guarda da tela na execução depois do ciclo 2. Como em guarda-da-tela.test.ts, cada caso roda
// o Playwright de verdade sobre um teste escrito numa pasta temporária; nada vai à rede.
// Um terceiro arquivo, para o Vitest rodá-lo em paralelo com os outros dois (CONSTRAINTS.md,
// tempo do check:tarefa).
import { describe, expect, it, afterEach } from 'vitest';
import { apagarPastas, rodar, TELA } from './rodar-a-guarda';

afterEach(() => {
  apagarPastas();
});

// Cada caso que viola passava no 60021ae.
const ERRO_NO_CONSOLE = "await page.evaluate(() => console.error('erro escondido'));";

// Um documento respondido pelo route, no endereço dado, com os cabeçalhos e o corpo dados.
function documento(endereco: string, cabecalhos: string, corpo: string, status = 200): string {
  return `await page.route('${endereco}**', (rota) =>
    rota.fulfill({
      status: ${status},
      contentType: 'text/html',
      headers: ${cabecalhos},
      body: '<!doctype html><html lang="pt-BR"><title>caso</title>${corpo}</html>',
    }),
  );`;
}
const COM_CSP = `{ 'content-security-policy': "default-src 'none'" }`;
// Um script em linha: com a CSP ligada, é uma violação; com ela desligada, roda calado.
const SCRIPT_EM_LINHA = '<script>document.title = 1</script>';

describe('a guarda da tela, contra a CSP desligada por um apoio fora de tests/apoio/', () => {
  it.each([
    ['pelo bypassCSP', '{ bypassCSP: true }'],
    ['pelo contextOptions', '{ contextOptions: { bypassCSP: true } }'],
  ])('falha com a CSP desligada %s num apoio de tests/fixtures/', (_forma, opcoes) => {
    const r = rodar({
      teste: `import { semCsp } from '../fixtures/sem-csp';
${TELA}
semCsp(test);
test('sem a CSP', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, SCRIPT_EM_LINHA)}
  await page.goto('http://site.test/');
});
`,
      arquivo: 'tela/caso.spec.ts',
      apoios: {
        'fixtures/sem-csp.ts': `export function semCsp(t: { use: (opcoes: object) => void }): void {
  t.use(${opcoes});
}
`,
      },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: a CSP do contexto está desligada');
  });

  it('controle: a CSP desligada passa em seguranca/sem-rastro.spec.ts', () => {
    const r = rodar({
      teste: `${TELA}
test.use({ bypassCSP: true });
test('sem a CSP', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, SCRIPT_EM_LINHA)}
  await page.goto('http://site.test/');
});
`,
      arquivo: 'seguranca/sem-rastro.spec.ts',
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });
});

describe('a guarda da tela, contra o console trocado pela página', () => {
  it.each([
    [
      'o console.error redefinido',
      "Object.defineProperty(console, 'error', { value: () => undefined });",
    ],
    [
      'o console.error redefinido pelo Reflect',
      "Reflect.defineProperty(console, 'error', { value: () => undefined });",
    ],
    ['o window.console trocado', 'window.console = { ...console, error: () => undefined };'],
    [
      'o window.console redefinido',
      "Object.defineProperty(window, 'console', { value: { ...console, error: () => undefined } });",
    ],
  ])('acusa o erro com %s', (_forma, troca) => {
    const r = rodar({
      teste: `${TELA}
test('cala o console', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.addInitScript(() => {
    ${troca}
  });
  await page.goto('http://site.test/');
  ${ERRO_NO_CONSOLE}
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
  });

  it('acusa um console.assert que falha', () => {
    const r = rodar({
      teste: `${TELA}
test('afirma no console', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.goto('http://site.test/');
  await page.evaluate(() => console.assert(false, 'afirmação que falhou'));
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
  });

  // Passa (a guarda não acusa) se a trava do console.assert sair.
  it('acusa um console.assert que falha depois de a página trocar o console.assert', () => {
    const r = rodar({
      teste: `${TELA}
test('cala o console.assert', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.addInitScript(() => {
    Object.defineProperty(console, 'assert', { value: () => undefined });
  });
  await page.goto('http://site.test/');
  await page.evaluate(() => console.assert(false, 'afirmação que falhou'));
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: erros no console');
    expect(r.saida).toContain('afirmação que falhou');
  });

  it('controle: um console.assert que passa não é acusado', () => {
    const r = rodar({
      teste: `${TELA}
test('afirma no console', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.goto('http://site.test/');
  await page.evaluate(() => console.assert(true, 'afirmação que passou'));
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  // Passa a acusar se a guarda contar qualquer tipo de mensagem do console.
  it('controle: um console.log e um console.warn não são acusados', () => {
    const r = rodar({
      teste: `${TELA}
test('escreve no console', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.goto('http://site.test/');
  await page.evaluate(() => {
    console.log('um registro');
    console.warn('um alerta');
  });
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('controle: ler o console.error na página não é acusado', () => {
    const r = rodar({
      teste: `${TELA}
test('lê o console', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.goto('http://site.test/');
  const tipo = await page.evaluate(() => typeof console.error);
  if (tipo !== 'function') throw new Error(\`console.error: \${tipo}\`);
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });
});

describe('a guarda da tela, contra os documentos sem a CSP', () => {
  it('falha com um 300 sem Location, que o Chromium mostra', () => {
    const r = rodar({
      teste: `${TELA}
test('trezentos', async ({ page }) => {
  ${documento('http://site.test/', '{}', SCRIPT_EM_LINHA, 300)}
  await page.goto('http://site.test/');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: páginas do site sem a CSP');
  });

  // O Chromium não segue o 300, o 305, o 306 nem o 399, mesmo com o Location: mostra o corpo.
  // Todos passavam no 53100a0. O 305 e o 306 seguram uma faixa de 301 a 308 no lugar da lista.
  it.each([300, 305, 306, 399])(
    'falha com um %i com Location, que o navegador não segue',
    (status) => {
      const r = rodar({
        teste: `${TELA}
test('não redireciona', async ({ page }) => {
  ${documento('http://site.test/', `{ location: '/fim' }`, SCRIPT_EM_LINHA, status)}
  await page.goto('http://site.test/');
});
`,
      });

      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain('Error: páginas do site sem a CSP');
    },
  );

  // O Chromium ignora o Location vazio e mostra o corpo. Passava no e7ac95d.
  it('falha com um 302 com o Location vazio, que o navegador não segue', () => {
    const r = rodar({
      teste: `${TELA}
test('não redireciona', async ({ page }) => {
  ${documento('http://site.test/', `{ location: '' }`, SCRIPT_EM_LINHA, 302)}
  await page.goto('http://site.test/');
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: páginas do site sem a CSP');
  });

  // O route não responde ao destino de um redirecionamento: o caso abre um servidor local.
  it.each([301, 302, 303, 307, 308])(
    'controle: passa com um %i de verdade, que traz o Location',
    (status) => {
      const r = rodar({
        teste: `import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
${TELA}
test('redireciona', async ({ page }) => {
  const servidor = createServer((pedido, resposta) => {
    if (pedido.url === '/vai') resposta.writeHead(${status}, { location: '/fim' }).end();
    else
      resposta
        .writeHead(200, { 'content-type': 'text/html', 'content-security-policy': "default-src 'none'" })
        .end('<!doctype html><html lang="pt-BR"><title>fim</title></html>');
  });
  await new Promise<void>((pronto) => servidor.listen(0, '127.0.0.1', pronto));
  const { port } = servidor.address() as AddressInfo;
  await page.goto(\`http://127.0.0.1:\${port}/vai\`);
  await new Promise((pronto) => servidor.close(pronto));
});
`,
      });

      expect(r.codigo, r.saida).toBe(0);
      expect(r.saida).toContain('1 passed');
    },
  );

  it('falha quando não há as origens do site', () => {
    const r = rodar({
      teste: `${TELA}
test('sem as origens', async ({ page }) => {
  ${documento('http://site.test/', COM_CSP, '<main>limpa</main>')}
  await page.goto('http://site.test/');
});
`,
      variaveis: { TELA_ENDERECO_PREVIA: '', TELA_ENDERECO_PRODUCAO: '' },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: a guarda da tela não tem as origens do site');
  });

  it.each([
    [
      'de outra origem',
      `${documento('http://outro.test/', '{}', SCRIPT_EM_LINHA)}\n  await page.goto('http://outro.test/');`,
    ],
    ['posto pelo setContent', `await page.setContent('${SCRIPT_EM_LINHA}');`],
    ['de um data:', `await page.goto('data:text/html,${SCRIPT_EM_LINHA}');`],
    ['de um file://', "await page.goto(new URL('./pagina.html', import.meta.url).href);"],
  ])('falha com um documento de topo sem a CSP, %s', (_forma, abrir) => {
    const r = rodar({
      teste: `${TELA}
test('sem a CSP', async ({ page }) => {
  ${abrir}
});
`,
      apoios: { 'pagina.html': `<!doctype html><title>arquivo</title>${SCRIPT_EM_LINHA}` },
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: documentos de topo sem a CSP');
  });

  it('controle: passa sem navegar, na página em branco', () => {
    const r = rodar({
      teste: `${TELA}
test('em branco', async ({ page }) => {
  await page.evaluate(() => document.title);
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('controle: passa com a página de erro de uma navegação bloqueada', () => {
    const r = rodar({
      teste: `${TELA}
test('bloqueada', async ({ page }) => {
  await page.route('http://fora.test/**', (rota) => rota.abort());
  const bloqueou = await page.goto('http://fora.test/').then(() => false, () => true);
  if (!bloqueou) throw new Error('a navegação não foi bloqueada');
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });
});

// Uma janela aberta por window.open(''), com o conteúdo escrito depois. No Chromium, a janela
// troca o documento em que o script da guarda rodou por outro: os três passavam no 53100a0.
describe('a guarda da tela, contra o conteúdo escrito numa janela nova', () => {
  it.each([
    [
      'pelo document.write',
      `await page.evaluate(() => {
    const janela = window.open('');
    janela?.document.write('<p>x</p>${SCRIPT_EM_LINHA}');
  });`,
    ],
    [
      'pelo append',
      `await page.evaluate(() => {
    window.open('')?.document.body.append('texto');
  });`,
    ],
    [
      'pelo document.write na própria janela',
      `const [janela] = await Promise.all([
    page.context().waitForEvent('page'),
    page.evaluate(() => void window.open('')),
  ]);
  await janela.evaluate(() => document.write('<p>x</p>${SCRIPT_EM_LINHA}'));`,
    ],
  ])('falha no Chromium com o conteúdo posto %s', (_forma, abrir) => {
    const r = rodar({
      teste: `${TELA}
test('janela nova', async ({ page }) => {
  ${abrir}
});
`,
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: documentos de topo sem a CSP');
  });

  it('controle: passa com uma janela nova sem conteúdo', () => {
    const r = rodar({
      teste: `${TELA}
test('janela nova', async ({ page }) => {
  await page.evaluate(() => void window.open(''));
});
`,
    });

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 passed');
  });

  it('falha também no WebKit, que mantém o documento', () => {
    const r = rodar({
      teste: `${TELA}
test('janela nova', async ({ page }) => {
  await page.evaluate(() => {
    const janela = window.open('');
    janela?.document.write('<p>x</p>${SCRIPT_EM_LINHA}');
  });
});
`,
      projetos: ['webkit-celular'],
    });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Error: documentos de topo sem a CSP');
  });
});
