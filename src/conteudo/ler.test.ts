// A leitura da pasta do conteúdo: a variável CONTEUDO vira um caminho, e por isso só
// aceita uma pasta dentro do repositório. Os casos usam pastas temporárias de verdade.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { carregarConteudo, lerPasta, motivoDe, pastaDoConteudo } from './ler';

let raiz: string;

function escrever(caminho: string, texto: string): void {
  mkdirSync(dirname(join(raiz, caminho)), { recursive: true });
  writeFileSync(join(raiz, caminho), texto);
}

beforeEach(() => {
  raiz = realpathSync(mkdtempSync(join(tmpdir(), 'conteudo-')));
});

afterEach(() => rmSync(raiz, { recursive: true, force: true }));

describe('pastaDoConteudo', () => {
  it('sem a variável, é conteudo', () => {
    mkdirSync(join(raiz, 'conteudo'));

    expect(pastaDoConteudo(raiz, undefined)).toEqual({ ok: true, valor: 'conteudo' });
  });

  it('com a variável vazia, também é conteudo', () => {
    mkdirSync(join(raiz, 'conteudo'));

    expect(pastaDoConteudo(raiz, '')).toEqual({ ok: true, valor: 'conteudo' });
  });

  it('aceita uma pasta dentro do repositório, sem a barra do fim', () => {
    mkdirSync(join(raiz, 'tests/fixtures/conteudo'), { recursive: true });

    expect(pastaDoConteudo(raiz, 'tests/fixtures/conteudo/')).toEqual({
      ok: true,
      valor: 'tests/fixtures/conteudo',
    });
  });

  it.each([
    ['..'],
    ['../conteudo'],
    ['conteudo/../..'],
    ['/etc'],
    ['./conteudo'],
    ['C:\\conteudo'],
    ['conteudo\\..\\..'],
    ['.git'],
    ['conteudo//x'],
    ['conteudo/ x'],
  ])('recusa "%s"', (valor) => {
    const resultado = pastaDoConteudo(raiz, valor);

    expect(resultado).toEqual({
      ok: false,
      erros: [
        `CONTEUDO precisa ser uma pasta dentro do repositório, como tests/fixtures/conteudo (só letras, números, hífen, sublinhado e barra, sem ".." nem caminho absoluto); veio "${valor}".`,
      ],
    });
  });

  it('recusa a pasta que não existe, e diz qual', () => {
    expect(pastaDoConteudo(raiz, 'conteudo-novo')).toEqual({
      ok: false,
      erros: [`CONTEUDO: a pasta "conteudo-novo" não existe em ${raiz}.`],
    });
  });

  it('recusa um arquivo no lugar da pasta', () => {
    escrever('conteudo', 'não é pasta');

    expect(pastaDoConteudo(raiz, 'conteudo')).toEqual({
      ok: false,
      erros: [`CONTEUDO: a pasta "conteudo" não existe em ${raiz}.`],
    });
  });

  it('recusa um link simbólico para a própria raiz do repositório', () => {
    symlinkSync(raiz, join(raiz, 'conteudo'));

    expect(pastaDoConteudo(raiz, 'conteudo')).toEqual({
      ok: false,
      erros: ['CONTEUDO: a pasta "conteudo" leva para fora do repositório.'],
    });
  });

  it('recusa um link simbólico que leva para fora do repositório', () => {
    const fora = realpathSync(mkdtempSync(join(tmpdir(), 'fora-')));
    symlinkSync(fora, join(raiz, 'conteudo'));

    const resultado = pastaDoConteudo(raiz, 'conteudo');
    rmSync(fora, { recursive: true, force: true });

    expect(resultado).toEqual({
      ok: false,
      erros: ['CONTEUDO: a pasta "conteudo" leva para fora do repositório.'],
    });
  });
});

describe('lerPasta', () => {
  it('lê o export default de cada arquivo, com o caminho dentro da pasta', async () => {
    escrever('conteudo/site.ts', 'export default { a: 1 };\n');
    escrever('conteudo/projetos/loja.ts', 'export default { b: 2 } satisfies { b: number };\n');

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado).toEqual({
      ok: true,
      valor: [
        { caminho: 'projetos/loja.ts', dados: { b: 2 } },
        { caminho: 'site.ts', dados: { a: 1 } },
      ],
    });
  });

  it('ignora os arquivos que começam com ponto, como o .DS_Store do Finder', async () => {
    escrever('conteudo/site.ts', 'export default { a: 1 };\n');
    escrever('conteudo/.DS_Store', '\0');
    escrever('conteudo/projetos/.DS_Store', '\0');

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado.ok && resultado.valor.map(({ caminho }) => caminho)).toEqual(['site.ts']);
  });

  it('passa o arquivo que não é .ts sem ler, para a validação acusar o lugar', async () => {
    escrever('conteudo/projetos/loja.json', '{}');

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado).toEqual({
      ok: true,
      valor: [{ caminho: 'projetos/loja.json', dados: undefined }],
    });
  });

  it('acusa o arquivo que não abre, com o caminho', async () => {
    escrever('conteudo/site.ts', 'export default { a: ;\n');

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erros[0]).toMatch(/^conteudo\/site\.ts: não deu para ler: /);
  });

  it('o erro que não é de escrita fica só com o motivo', async () => {
    escrever('conteudo/site.ts', "throw new Error('quebrou');\n");

    expect(await lerPasta(raiz, 'conteudo')).toEqual({
      ok: false,
      erros: ['conteudo/site.ts: não deu para ler: quebrou'],
    });
  });

  it('acusa um link simbólico dentro da pasta', async () => {
    escrever('conteudo/outro.ts', 'export default {};\n');
    symlinkSync(join(raiz, 'conteudo/outro.ts'), join(raiz, 'conteudo/site.ts'));

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado).toEqual({
      ok: false,
      erros: ['conteudo/site.ts: link simbólico não é aceito; use o arquivo de verdade'],
    });
  });
});

describe('lerPasta não executa o que não devia', () => {
  // Cada arquivo grava uma marca ao ser importado: sem a marca, ele não rodou.
  const marcador = (marca: string) =>
    `import { writeFileSync } from 'node:fs';\nwriteFileSync(${JSON.stringify(marca)}, 'rodou');\nexport default {};\n`;

  it('não entra numa pasta que é link simbólico, nem executa o que há nela', async () => {
    const fora = realpathSync(mkdtempSync(join(tmpdir(), 'fora-')));
    const marca = join(fora, 'marca');
    writeFileSync(join(fora, 'p.ts'), marcador(marca));
    mkdirSync(join(raiz, 'conteudo'));
    symlinkSync(fora, join(raiz, 'conteudo/projetos'));

    const resultado = await lerPasta(raiz, 'conteudo');
    const rodou = existsSync(marca);
    rmSync(fora, { recursive: true, force: true });

    expect(resultado).toEqual({
      ok: false,
      erros: ['conteudo/projetos: link simbólico não é aceito; use o arquivo de verdade'],
    });
    expect(rodou).toBe(false);
  });

  it('com um link na pasta, não executa nenhum arquivo', async () => {
    const marca = join(raiz, 'marca');
    escrever('conteudo/site.ts', marcador(marca));
    escrever('conteudo/outro.ts', 'export default {};\n');
    symlinkSync(join(raiz, 'conteudo/outro.ts'), join(raiz, 'conteudo/projetos.ts'));

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado.ok).toBe(false);
    expect(existsSync(marca)).toBe(false);
  });

  it('não executa o .ts que está fora do lugar, e o passa sem dados', async () => {
    const marca = join(raiz, 'marca');
    escrever('conteudo/outros/x.ts', marcador(marca));

    const resultado = await lerPasta(raiz, 'conteudo');

    expect(resultado).toEqual({ ok: true, valor: [{ caminho: 'outros/x.ts', dados: undefined }] });
    expect(existsSync(marca)).toBe(false);
  });

  it('não executa o .ts com um nome que não serve de id', async () => {
    const marca = join(raiz, 'marca');
    escrever('conteudo/projetos/Loja.ts', marcador(marca));

    await lerPasta(raiz, 'conteudo');

    expect(existsSync(marca)).toBe(false);
  });
});

describe('carregarConteudo', () => {
  it('devolve os erros da validação', async () => {
    escrever('conteudo/projetos/loja.ts', 'export default {};\n');

    const resultado = await carregarConteudo(raiz, undefined, 'previa');

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erros).toContain('conteudo/site.ts: o arquivo está faltando');
  });
});

describe('carregarConteudo, com as pastas do repositório', () => {
  const RAIZ = process.cwd();

  it('a fixture limpa passa na produção', async () => {
    const resultado = await carregarConteudo(RAIZ, 'tests/fixtures/conteudo', 'producao');

    expect(resultado.ok).toBe(true);
  });

  it('o conteúdo de exemplo passa na prévia', async () => {
    const resultado = await carregarConteudo(RAIZ, undefined, 'previa');

    expect(resultado.ok).toBe(true);
  });

  it('o conteúdo de exemplo barra a produção, citando cada arquivo marcado', async () => {
    const resultado = await carregarConteudo(RAIZ, undefined, 'producao');

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erros).toContain(
      'conteudo/site.ts: exemplo: conteúdo de exemplo não vai para a produção; troque pelo real e apague a linha "exemplo: true"',
    );
  });

  it('a pasta errada devolve o erro da variável', async () => {
    const resultado = await carregarConteudo(RAIZ, '../fora', 'previa');

    expect(resultado.ok).toBe(false);
    expect(!resultado.ok && resultado.erros[0]).toMatch(/^CONTEUDO precisa ser uma pasta/);
  });
});

// O Vitest transforma o .ts antes do Node, e o erro de escrita dele é outro: aqui o erro tem a forma
// do Node, e tests/conteudo/build.test.ts confere a mensagem no build de verdade.
describe('motivoDe', () => {
  const erroDeEscrita = (stack: string) =>
    Object.assign(new SyntaxError("Expected ',', got 'ident'"), { stack });

  it('o erro de escrita diz a linha e o que conferir', () => {
    const erro = erroDeEscrita("/pasta/conteudo/site.ts:15\n  en: 'I'm here',\n         ^\n");

    expect(motivoDe(erro)).toBe(
      "confira a linha 15 e a anterior: pode faltar uma vírgula ou uma aspa, e o texto com apóstrofo, como I'm, vai entre aspas duplas (Expected ',', got 'ident')",
    );
  });

  it('a palavra sem aspas diz a linha e a palavra', () => {
    const erro = Object.assign(new ReferenceError('concluido is not defined'), {
      stack:
        'ReferenceError: concluido is not defined\n    at file:///pasta/conteudo/projetos/loja.ts:15:11\n    at node:internal:702:24',
    });

    expect(motivoDe(erro)).toBe(
      'confira a linha 15: falta pôr uma palavra entre aspas, ou ela é um true ou false com maiúscula (concluido is not defined)',
    );
  });

  it.each([
    [
      erroDeEscrita("SyntaxError: Expected ','\n    at interno:62\n    at fim"),
      /^confira o arquivo: pode faltar uma vírgula/,
    ],
    [
      Object.assign(new ReferenceError('x is not defined'), {
        stack: '    at node:internal:702:24',
      }),
      /^confira o arquivo: falta pôr uma palavra entre aspas/,
    ],
  ])('sem a linha do arquivo no stack, diz para conferir o arquivo (%s)', (erro, mensagem) => {
    expect(motivoDe(erro)).toMatch(mensagem);
  });

  it('o que não é um erro vira texto', () => {
    expect(motivoDe('quebrou')).toBe('quebrou');
  });
});
