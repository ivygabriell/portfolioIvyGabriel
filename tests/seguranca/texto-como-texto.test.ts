// Prova da linha "Texto como texto" do CONSTRAINTS.md no ESLint: o conteúdo
// aparece sempre literal. Cada caso roda o ESLint com a
// configuração do projeto. O controle positivo é a regra esperada no achado.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { beforeAll, describe, expect, it } from 'vitest';
import { regrasAcionadas } from '../apoio/lint';

// O primeiro lint do arquivo monta o programa do TypeScript. Com a máquina carregada, ele já
// passou dos 20 s de um teste (issue #82): roda aqui, com o tempo explícito.
const TEMPO_DO_PRIMEIRO_LINT = 60_000;
beforeAll(async () => {
  await regrasAcionadas('export {};\n', 'src/caso.ts');
}, TEMPO_DO_PRIMEIRO_LINT);

describe('texto como texto: APIs que interpretam HTML', () => {
  it('recusa atribuir innerHTML', async () => {
    const codigo = 'export function f(el: Element, t: string): void {\n  el.innerHTML = t;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa innerHTML com acesso por colchetes', async () => {
    const codigo = "export function f(el: Element, t: string): void {\n  el['innerHTML'] = t;\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  it('recusa innerHTML num objeto passado ao Object.assign', async () => {
    const codigo =
      'export function f(el: Element, t: string): void {\n  Object.assign(el, { innerHTML: t });\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  it('recusa outerHTML', async () => {
    const codigo = 'export function f(el: Element, t: string): void {\n  el.outerHTML = t;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa insertAdjacentHTML', async () => {
    const codigo =
      "export function f(el: Element, t: string): void {\n  el.insertAdjacentHTML('beforeend', t);\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa document.write', async () => {
    const codigo = 'export function f(t: string): void {\n  document.write(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa document.writeln', async () => {
    const codigo = 'export function f(t: string): void {\n  document.writeln(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa window.document.write', async () => {
    const codigo = 'export function f(t: string): void {\n  window.document.write(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  it('recusa DOMParser.parseFromString', async () => {
    const codigo =
      "export function f(t: string): Document {\n  return new DOMParser().parseFromString(t, 'text/html');\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa Document.parseHTMLUnsafe', async () => {
    const codigo =
      'export function f(t: string): Document {\n  return Document.parseHTMLUnsafe(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa createContextualFragment', async () => {
    const codigo =
      'export function f(t: string): DocumentFragment {\n  return document.createRange().createContextualFragment(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa setHTMLUnsafe', async () => {
    const codigo = 'export function f(el: Element, t: string): void {\n  el.setHTMLUnsafe(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa srcdoc', async () => {
    const codigo =
      'export function f(el: HTMLIFrameElement, t: string): void {\n  el.srcdoc = t;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it("recusa setAttribute('srcdoc')", async () => {
    const codigo =
      "export function f(el: Element, t: string): void {\n  el.setAttribute('srcdoc', t);\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });
});

describe('texto como texto: HTML pelo React', () => {
  it('recusa o atributo dangerouslySetInnerHTML', async () => {
    const codigo =
      'export function A({ t }: { t: string }) {\n  return <p dangerouslySetInnerHTML={{ __html: t }} />;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('no-restricted-syntax');
  });

  it('recusa dangerouslySetInnerHTML num objeto de propriedades', async () => {
    const codigo =
      'export const props = (t: string) => ({ dangerouslySetInnerHTML: { __html: t } });\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  it('recusa dangerouslySetInnerHTML entre aspas num objeto de propriedades', async () => {
    const codigo =
      "export const props = (t: string) => ({ 'dangerouslySetInnerHTML': { __html: t } });\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  it('recusa atribuir props.dangerouslySetInnerHTML', async () => {
    const codigo =
      'export function f(props: { dangerouslySetInnerHTML?: object }, t: string): void {\n  props.dangerouslySetInnerHTML = { __html: t };\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-properties');
  });

  it('recusa o atributo srcDoc', async () => {
    const codigo =
      'export function A({ t }: { t: string }) {\n  return <iframe title="a" srcDoc={t} />;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('no-restricted-syntax');
  });

  it('recusa o atributo srcdoc em minúsculas', async () => {
    const codigo =
      'export function A({ t }: { t: string }) {\n  return <iframe title="a" {...{ srcdoc: t }} srcdoc={t} />;\n}\n';
    const regras = await regrasAcionadas(codigo, 'src/Caso.tsx');
    expect(regras.filter((regra) => regra === 'no-restricted-syntax')).toHaveLength(3);
  });

  it('recusa srcDoc num objeto de propriedades', async () => {
    const codigo = 'export const props = (t: string) => ({ srcDoc: t });\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });

  // Uma propriedade espalhada pode trazer dangerouslySetInnerHTML sem o nome aparecer.
  it('recusa propriedades espalhadas num elemento', async () => {
    const codigo =
      'export function A({ dados }: { dados: object }) {\n  return <p {...dados} />;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('no-restricted-syntax');
  });

  it.each([
    [
      'createElement',
      "import { createElement } from 'react';\nexport const A = (p: object) => createElement('p', p);\n",
    ],
    [
      'createElement com apelido',
      "import { createElement as h } from 'react';\nexport const A = (p: object) => h('p', p);\n",
    ],
    [
      'React.createElement',
      "import * as React from 'react';\nexport const A = (p: object) => React.createElement('p', p);\n",
    ],
    [
      'createElement desestruturado',
      "import * as React from 'react';\nconst { createElement } = React;\nexport const A = (p: object) => createElement('p', p);\n",
    ],
    [
      'cloneElement',
      "import { cloneElement } from 'react';\nexport const A = (p: object) => cloneElement(<p />, p);\n",
    ],
    [
      'jsx',
      "import { jsx } from 'react/jsx-runtime';\nexport const A = (p: object) => jsx('p', p);\n",
    ],
  ])('recusa %s do React', async (_forma, codigo) => {
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toContain('no-restricted-syntax');
  });

  it('recusa innerHTML com template literal entre colchetes', async () => {
    const codigo = 'export function f(el: Element, t: string): void {\n  el[`innerHTML`] = t;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-restricted-syntax');
  });
});

describe('texto como texto: código montado a partir de texto', () => {
  it('recusa new Function', async () => {
    const codigo = 'export function f(t: string): unknown {\n  return new Function(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-new-func');
  });

  it('recusa eval', async () => {
    const codigo = 'export function f(t: string): unknown {\n  return eval(t);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-eval');
  });

  it.each([
    'setTimeout(t, 0)',
    'setInterval(t, 10)',
    'window.setTimeout(t, 0)',
    'globalThis.setTimeout(t, 0)',
  ])('recusa eval implícito com o texto numa variável: %s', async (chamada) => {
    const codigo = `export function f(t: string): void {\n  ${chamada};\n}\n`;
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain(
      '@typescript-eslint/no-implied-eval',
    );
  });

  it('recusa eval implícito no setTimeout', async () => {
    const codigo = "export function f(): void {\n  setTimeout('alert(1)', 10);\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toContain('no-implied-eval');
  });
});

describe('texto como texto: casos limpos', () => {
  it('aceita textContent', async () => {
    const codigo = 'export function f(el: Element, t: string): void {\n  el.textContent = t;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([]);
  });

  it('aceita setTimeout com função', async () => {
    const codigo = 'export function f(g: () => void): void {\n  setTimeout(g, 10);\n}\n';
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([]);
  });

  it('aceita document.createElement, que não recebe HTML', async () => {
    const codigo =
      "export function f(t: string): HTMLElement {\n  const p = document.createElement('p');\n  p.textContent = t;\n  return p;\n}\n";
    expect(await regrasAcionadas(codigo, 'src/caso.ts')).toEqual([]);
  });

  it('aceita propriedades espalhadas num teste, que não vai para o site', async () => {
    const codigo =
      "import { expect, it } from 'vitest';\nconst A = (p: { t: string }) => <p>{p.t}</p>;\nconst dados = { t: 'a' };\nit('x', () => {\n  expect(<A {...dados} />).toBeDefined();\n});\n";
    expect(await regrasAcionadas(codigo, 'src/Caso.test.tsx')).toEqual([]);
  });

  it('aceita texto em expressão de um componente', async () => {
    const codigo = 'export function A({ t }: { t: string }) {\n  return <p>{t}</p>;\n}\n';
    expect(await regrasAcionadas(codigo, 'src/Caso.tsx')).toEqual([]);
  });
});
