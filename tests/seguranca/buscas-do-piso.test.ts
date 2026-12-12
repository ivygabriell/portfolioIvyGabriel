// Prova das buscas que completam o ESLint e o gitleaks (CONSTRAINTS.md):
// - set:html nos .astro ("Texto como texto");
// - comentários que tiram linhas da cobertura e o que pede ao gitleaks para ignorar
//   uma linha (piso), e um .gitleaksignore (piso);
// - o <script> de um .astro que só importa um módulo ("Cobertura");
// - pastas geradas rastreadas pelo Git e dados de contato em .svg ("Segredos": o
//   gitleaks não varre essas pastas nem os .svg).
// Os casos que violam são comitados, como num PR; os trechos proibidos são montados
// em tempo de execução. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EMAIL_DO_GIT_DE_TESTE,
  EMAIL_EXEMPLO,
  EMAIL_FORA_DA_LISTA,
  EMAIL_RESERVADO,
  LINK_WHATSAPP,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONES_EM_FORMATOS_COMUNS,
  TELEFONES_EM_OUTROS_FORMATOS,
} from '../fixtures/contato';

const SCRIPT = resolve('scripts/buscas-do-piso.mjs');
const repositorios: string[] = [];

const SET_HTML = ['set', 'html'].join(':');
const IGNORAR_ISTANBUL = ['istanbul', 'ignore', 'next'].join(' ');
const IGNORAR_V8 = ['v8', 'ignore', 'next'].join(' ');
const IGNORAR_C8 = ['c8', 'ignore', 'next'].join(' ');
const PERMITIR_GITLEAKS = ['gitleaks', 'allow'].join(':');

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

function escrever(raiz: string, arquivos: Record<string, string>): void {
  for (const [arquivo, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
    writeFileSync(join(raiz, arquivo), conteudo);
  }
}

// Repositório com os arquivos comitados (git add -f, para passar por cima do .gitignore).
function repositorio(arquivos: Record<string, string>): string {
  const raiz = mkdtempSync(join(tmpdir(), 'buscas-'));
  repositorios.push(raiz);
  git(raiz, 'init', '-q');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  escrever(raiz, { 'leia.txt': 'início\n', ...arquivos });
  git(raiz, 'add', '-f', '-A');
  git(raiz, 'commit', '-qm', 'arquivos');
  return raiz;
}

function buscar(raiz: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('buscas do piso: o que viola, comitado', () => {
  it('acha set:html num .astro', () => {
    const r = buscar(repositorio({ 'src/pages/a.astro': `<p ${SET_HTML}={t} />\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it('acha o comentário do istanbul que tira linha da cobertura', () => {
    const r = buscar(
      repositorio({ 'src/a.ts': `/* ${IGNORAR_ISTANBUL} */\nexport const a = 1;\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário do v8 que tira linha da cobertura', () => {
    const r = buscar(
      repositorio({ 'src/a.ts': `/* ${IGNORAR_V8} -- @preserve */\nexport const a = 1;\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário do c8 que tira linha da cobertura', () => {
    const r = buscar(repositorio({ 'src/a.ts': `/* ${IGNORAR_C8} */\nexport const a = 1;\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/a.ts:1');
  });

  it('acha o comentário que pede ao gitleaks para ignorar a linha', () => {
    const r = buscar(
      repositorio({ 'scripts/a.mjs': `export const a = 1; // ${PERMITIR_GITLEAKS}\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('scripts/a.mjs:1');
  });

  it('acha um .gitleaksignore', () => {
    const r = buscar(repositorio({ '.gitleaksignore': 'abc:src/a.ts:regra:1\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('.gitleaksignore');
  });

  it('acha um <script> de .astro com código além do import', () => {
    const astro =
      "<script>\n  import { iniciar } from '../conversa/iniciar';\n  iniciar();\n</script>\n";
    const r = buscar(repositorio({ 'src/pages/a.astro': astro }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it('acha um <script> de .astro com atributo', () => {
    const astro = "<script is:inline>\n  import '../conversa/iniciar';\n</script>\n";
    const r = buscar(repositorio({ 'src/pages/a.astro': astro }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it('acha um <SCRIPT> em maiúsculas com código além do import', () => {
    const astro = '<SCRIPT>\n  alert(1);\n</SCRIPT>\n';
    const r = buscar(repositorio({ 'src/pages/a.astro': astro }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/pages/a.astro:1');
  });

  it.each([
    'dist/index.html',
    'coverage/lcov.info',
    '.astro/types.d.ts',
    '.ferramentas/x',
    '.eslintcache',
    'pacote/node_modules/dep/index.js',
  ])('acha %s rastreado pelo Git, que o gitleaks não varre', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'gerado\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${arquivo}: rastreado pelo Git numa pasta gerada`);
  });

  it.each([
    'src/eslint.config.mjs',
    'src/prettier.config.mjs',
    'src/.prettierrc',
    'src/.prettierrc.json',
    'src/tsconfig.json',
    'src/tsconfig.app.json',
    'src/.npmrc',
    'src/.gitleaksignore',
    'src/vitest.config.ts',
    'src/astro.config.mjs',
    'src/.gitattributes',
    'src/.editorconfig',
  ])('acha a configuração aninhada %s', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'x\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${arquivo}: configuração fora da raiz`);
  });

  it('acha um link simbólico rastreado pelo Git', () => {
    const raiz = repositorio({});
    symlinkSync('/etc/hosts', join(raiz, 'atalho'));
    git(raiz, 'add', 'atalho');
    git(raiz, 'commit', '-qm', 'link');
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('atalho: link simbólico');
  });

  it('acha um link simbólico novo, ainda fora do Git', () => {
    const raiz = repositorio({});
    symlinkSync('../fora', join(raiz, 'atalho'));
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('atalho: link simbólico');
  });

  // Regra por regra, num .svg, que a configuração padrão do gitleaks não varre.
  it.each([
    ['telefone-br', TELEFONE_FORMATADO],
    ['telefone-e164', TELEFONE_E164],
    ['whatsapp-com-numero', LINK_WHATSAPP],
    ['email-fora-da-lista', EMAIL_FORA_DA_LISTA],
  ])('acha %s num .svg', (regra, valor) => {
    const svg = `<svg><text>${valor}</text></svg>\n`;
    const r = buscar(repositorio({ 'public/a.svg': svg }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`public/a.svg:1: ${regra}`);
    expect(r.saida).not.toContain(valor);
  });

  it.each([...TELEFONES_EM_FORMATOS_COMUNS, ...TELEFONES_EM_OUTROS_FORMATOS])(
    'acha o telefone no formato %s num .svg',
    (telefone) => {
      const r = buscar(repositorio({ 'public/a.svg': `<svg><text>${telefone}</text></svg>\n` }));
      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain('public/a.svg:1: telefone-br');
    },
  );

  it('acha um telefone num .SVG em maiúsculas', () => {
    const r = buscar(
      repositorio({ 'public/A.SVG': `<svg><text>${TELEFONE_FORMATADO}</text></svg>\n` }),
    );
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/A.SVG:1: telefone-br');
  });

  it.each(['config/gitleaks.toml', 'public/vendor.min.js', 'package-lock.json'])(
    'acha um telefone em %s, que o gitleaks pode pular',
    (arquivo) => {
      const r = buscar(repositorio({ [arquivo]: `"fone": "${TELEFONE_FORMATADO}"\n` }));
      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain(`${arquivo}:1: telefone-br`);
    },
  );
});

describe('buscas do piso: o que passa', () => {
  it('aceita um .astro com expressão e um <script> que só importa', () => {
    const astro =
      "---\nconst t = 'oi';\n---\n\n<p>{t}</p>\n<script>\n  import '../conversa/iniciar';\n  import { b } from './b';\n</script>\n";
    const r = buscar(
      repositorio({ 'src/pages/a.astro': astro, 'src/a.ts': 'export const a = 1;\n' }),
    );
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('3 arquivo(s) lido(s)');
  });

  it.each([EMAIL_EXEMPLO, EMAIL_RESERVADO, 'logo@2x.png'])(
    'aceita um .svg com %s, que não é e-mail fora da lista',
    (texto) => {
      const svg = `<svg viewBox="0 0 20 20"><text>${texto}</text></svg>\n`;
      const r = buscar(repositorio({ 'public/a.svg': svg }));
      expect(r.codigo, r.saida).toBe(0);
    },
  );

  it('aceita as configurações na raiz', () => {
    const r = buscar(
      repositorio({
        'eslint.config.mjs': 'export default [];\n',
        '.prettierrc.json': '{}\n',
        'tsconfig.json': '{}\n',
        '.gitattributes': '* text=auto\n',
        '.editorconfig': 'root = true\n',
      }),
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('lê uma linha longa com muitos caracteres de e-mail em pouco tempo', () => {
    const longa = `${'a'.repeat(200_000)}@b ${'c.'.repeat(1_000)}\n`;
    const inicio = Date.now();
    const r = buscar(repositorio({ 'public/longo.svg': longa }));
    expect(r.codigo, r.saida).toBe(0);
    expect(Date.now() - inicio).toBeLessThan(5_000);
  });

  it('não procura nos documentos em Markdown, que citam os trechos ao explicar a regra', () => {
    const r = buscar(repositorio({ 'CONSTRAINTS.md': `Proibido: \`${PERMITIR_GITLEAKS}\`.\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });

  it('controle: um arquivo novo ainda fora do Git também é lido', () => {
    const raiz = repositorio({});
    escrever(raiz, { 'src/novo.ts': `/* ${IGNORAR_C8} */\n` });
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/novo.ts:1');
  });
});

describe('buscas do piso: erro da ferramenta', () => {
  it('falha fora de um repositório Git', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'buscas-sem-git-'));
    repositorios.push(raiz);
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é um repositório Git');
  });

  it('falha quando não lê nenhum arquivo', () => {
    const raiz = mkdtempSync(join(tmpdir(), 'buscas-vazio-'));
    repositorios.push(raiz);
    git(raiz, 'init', '-q');
    const r = buscar(raiz);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('nenhum arquivo');
  });
});
