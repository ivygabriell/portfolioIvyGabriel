// Prova das buscas que completam o ESLint e o gitleaks (CONSTRAINTS.md):
// - comentários que tiram linhas da cobertura e o que pede ao gitleaks para ignorar
//   uma linha (piso), e um .gitleaksignore (piso);
// - pastas geradas rastreadas pelo Git e dados de contato em .svg ("Segredos": o
//   gitleaks não varre essas pastas nem os .svg).
// Os casos que violam são comitados, como num PR; os trechos proibidos são montados
// em tempo de execução. Os casos em que só o texto muda ficam num repositório por grupo, com um
// arquivo por caso: as buscas rodam uma vez, e cada caso confere todos os achados do seu
// arquivo. Com um repositório por caso, este arquivo era o mais lento do check:tarefa (issue
// #113). O caso que depende do nome do arquivo ou do Git tem repositório próprio.
// Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { TELEFONE_EM_HOST_FORA_DA_LISTA } from '../../scripts/regras-do-piso.mjs';
import {
  CAMINHOS_COM_NUMERO,
  EMAIL_DO_GIT_DE_TESTE,
  EMAIL_EXEMPLO,
  EMAIL_FORA_DA_LISTA,
  EMAIL_RESERVADO,
  LINK_WHATSAPP,
  OUTRAS_DATAS,
  PERIODOS,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TELEFONES_COM_HIFEN_DEPOIS_DO_9,
  TELEFONES_COM_TRACO_TIPOGRAFICO,
  TELEFONES_DA_REVISAO,
  TELEFONES_DEPOIS_DE_BARRA,
  TELEFONES_EM_FORMATOS_COMUNS,
  TELEFONES_EM_OUTROS_FORMATOS,
  TELEFONES_PARECIDOS_COM_PERIODO,
  IDS_DE_CERTIFICADO_FORA_DO_ENDERECO,
  PERIODOS_FORA_DE_ORDEM,
} from '../fixtures/contato';

const SCRIPT = resolve('scripts/buscas-do-piso.mjs');
const repositorios: string[] = [];

const IGNORAR_ISTANBUL = ['istanbul', 'ignore', 'next'].join(' ');
const IGNORAR_V8 = ['v8', 'ignore', 'next'].join(' ');
const IGNORAR_C8 = ['c8', 'ignore', 'next'].join(' ');
const PERMITIR_GITLEAKS = ['gitleaks', 'allow'].join(':');

// Quem assina os commits, sem um git config por repositório.
const AUTORIA = ['-c', 'user.name=Teste', '-c', `user.email=${EMAIL_DO_GIT_DE_TESTE}`];

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', [...AUTORIA, ...args], { cwd: raiz, encoding: 'utf8' });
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
  escrever(raiz, { 'leia.txt': 'início\n', ...arquivos });
  git(raiz, 'add', '-f', '-A');
  git(raiz, 'commit', '-qm', 'arquivos');
  return raiz;
}

function buscar(raiz: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT], { cwd: raiz, encoding: 'utf8' });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function apagarRepositorios(): void {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
}
afterEach(apagarRepositorios);

const TEMPO_DE_UM_GRUPO = 60_000;

/** Roda as buscas uma vez, antes dos casos, num repositório com o arquivo de cada um. */
function buscarAntes(arquivos: Record<string, string>): () => ReturnType<typeof buscar> {
  let r: ReturnType<typeof buscar>;
  beforeAll(() => {
    r = buscar(repositorio(arquivos));
    apagarRepositorios();
  }, TEMPO_DE_UM_GRUPO);
  return () => r;
}

/** Um arquivo por texto, com o número do caso no nome. */
function umPorCaso(
  textos: readonly string[],
  nome: (i: number) => string,
  conteudo: (texto: string) => string,
): Record<string, string> {
  return Object.fromEntries(textos.map((texto, i) => [nome(i), conteudo(texto)]));
}

/** Todos os achados de um arquivo, na ordem da saída: "<linha>: <regra ou motivo>". */
function achadosDe(saida: string, arquivo: string): string[] {
  return saida
    .split('\n')
    .filter((linha) => linha.startsWith(`  ${arquivo}:`))
    .map((linha) => linha.slice(`  ${arquivo}:`.length));
}

const contato = (regra: string): string => `1: ${regra}; tire o dado de contato do repositório`;
const svg = (texto: string): string => `<svg><text>${texto}</text></svg>\n`;

describe('buscas do piso: o que viola, comitado', () => {
  // Regra por regra, num .svg, que a configuração padrão do gitleaks não varre. O número
  // internacional e o do link também têm a forma de um telefone brasileiro.
  const POR_REGRA = [
    ['telefone-br', TELEFONE_FORMATADO, ['telefone-br']],
    ['telefone-e164', TELEFONE_E164, ['telefone-br', 'telefone-e164']],
    ['whatsapp-com-numero', LINK_WHATSAPP, ['telefone-br', 'whatsapp-com-numero']],
    ['email-fora-da-lista', EMAIL_FORA_DA_LISTA, ['email-fora-da-lista']],
  ] as const;
  const TELEFONES = [
    ...TELEFONES_EM_FORMATOS_COMUNS,
    ...TELEFONES_EM_OUTROS_FORMATOS,
    ...TELEFONES_COM_TRACO_TIPOGRAFICO,
    ...TELEFONES_COM_HIFEN_DEPOIS_DO_9,
    ...TELEFONES_PARECIDOS_COM_PERIODO,
    ...PERIODOS_FORA_DE_ORDEM,
    ...TELEFONES_DEPOIS_DE_BARRA,
    ...TELEFONES_DA_REVISAO,
    ...IDS_DE_CERTIFICADO_FORA_DO_ENDERECO,
  ];
  // O /verify/ sem https:// e sem host: acusa pela regra do certificado (issue #122).
  const [CAMINHO_SOLTO] = IDS_DE_CERTIFICADO_FORA_DO_ENDERECO;
  const resultado = buscarAntes({
    'src/istanbul.ts': `/* ${IGNORAR_ISTANBUL} */\nexport const a = 1;\n`,
    'src/v8.ts': `/* ${IGNORAR_V8} -- @preserve */\nexport const a = 1;\n`,
    'src/c8.ts': `/* ${IGNORAR_C8} */\nexport const a = 1;\n`,
    'scripts/a.mjs': `export const a = 1; // ${PERMITIR_GITLEAKS}\n`,
    ...umPorCaso(
      POR_REGRA.map(([, valor]) => valor),
      (i) => `public/regra-${i}.svg`,
      svg,
    ),
    ...umPorCaso(TELEFONES, (i) => `public/telefone-${i}.svg`, svg),
    'conteudo/periodo.csv': `${PERIODOS[0]},${TELEFONES_PARECIDOS_COM_PERIODO[1]}\n`,
    'conteudo/certificado.csv': `${CAMINHOS_COM_NUMERO[0]},${TELEFONE_SO_DIGITOS}\n`,
    'conteudo/link.csv': `${CAMINHOS_COM_NUMERO[1]}, ${TELEFONE_SO_DIGITOS}\n`,
  });

  it('acha o comentário do istanbul que tira linha da cobertura', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'src/istanbul.ts')).toEqual([
      '1: comentário que tira linhas da cobertura',
    ]);
  });

  it('acha o comentário do v8 que tira linha da cobertura', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'src/v8.ts')).toEqual(['1: comentário que tira linhas da cobertura']);
  });

  it('acha o comentário do c8 que tira linha da cobertura', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'src/c8.ts')).toEqual(['1: comentário que tira linhas da cobertura']);
  });

  it('acha o comentário que pede ao gitleaks para ignorar a linha', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'scripts/a.mjs')).toEqual([
      '1: comentário que pede ao gitleaks para ignorar a linha',
    ]);
  });

  it('acha um .gitleaksignore', () => {
    const r = buscar(repositorio({ '.gitleaksignore': 'abc:src/a.ts:regra:1\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('.gitleaksignore');
  });

  it.each([
    'dist/index.html',
    'coverage/lcov.info',
    'dist-ssr/entrada.js',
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
    'src/vite.config.ts',
    'src/.gitattributes',
    'src/.editorconfig',
  ])('acha a configuração aninhada %s', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'x\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${arquivo}: configuração fora da raiz`);
  });

  it.each([
    'src/Caso.spec.tsx',
    'src/caso.test.mts',
    'src/caso.test.js',
    'tests/caso.spec.ts',
    'tests/Caso.Test.ts',
    'conteudo/caso.test.ts',
    'scripts/caso.test.mjs',
    'caso.test.ts',
    'processo/caso.test.mjs',
    // Fora da lista do Playwright, ou com outra extensão.
    'tests/metas/caso.spec.ts',
    'tests/apoio/caso.spec.ts',
    'tests/tela/caso.spec.tsx',
    'tests/tela/Caso.Spec.ts',
    // Na pasta só do Playwright, o Vitest rodaria um teste de tela.
    'tests/tela/caso.test.ts',
    'tests/tela/sub/caso.test.tsx',
  ])('acha %s, um teste que nenhum comando roda', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'export {};\n' }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`${arquivo}: teste que nenhum comando roda`);
  });

  it.each([
    'tests/tela/caso.spec.ts',
    'tests/tela/sub/caso.spec.ts',
    'tests/seguranca/caso.spec.ts',
    'tests/seguranca/caso.test.ts',
  ])('aceita %s, que o Playwright ou o Vitest roda', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'export {};\n' }));
    expect(r.saida).not.toContain('teste que nenhum comando roda');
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

  it.each(POR_REGRA.map(([regra, valor, regras], i) => [regra, valor, regras, i] as const))(
    'acha %s num .svg',
    (_regra, valor, regras, i) => {
      const r = resultado();
      expect(r.codigo, r.saida).toBe(1);
      expect(achadosDe(r.saida, `public/regra-${i}.svg`)).toEqual(regras.map(contato));
      expect(r.saida).not.toContain(valor);
    },
  );

  it.each(TELEFONES.map((telefone, i) => [telefone, i] as const))(
    'acha o telefone no formato %s num .svg',
    (telefone, i) => {
      const r = resultado();
      expect(r.codigo, r.saida).toBe(1);
      expect(achadosDe(r.saida, `public/telefone-${i}.svg`)).toEqual([
        contato(telefone === CAMINHO_SOLTO ? 'telefone-br-certificado' : 'telefone-br'),
      ]);
    },
  );

  it('acha um telefone colado a um período, só com a vírgula entre os dois', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'conteudo/periodo.csv')).toEqual([contato('telefone-br')]);
  });

  // A regra telefone-br acusa o telefone, e não só a do certificado.
  it('acha um telefone colado ao número de um certificado', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'conteudo/certificado.csv')).toEqual([
      contato('telefone-br'),
      contato('telefone-br-certificado'),
    ]);
  });

  it('acha um telefone depois de um link de certificado aceito, de uma vírgula e de um espaço', () => {
    const r = resultado();
    expect(r.codigo, r.saida).toBe(1);
    expect(achadosDe(r.saida, 'conteudo/link.csv')).toEqual([contato('telefone-br')]);
  });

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
  const EMAILS = [EMAIL_EXEMPLO, EMAIL_RESERVADO, 'logo@2x.png'];
  const TEXTOS = [...PERIODOS, ...OUTRAS_DATAS, ...CAMINHOS_COM_NUMERO];
  const LIMPOS = {
    ...umPorCaso(
      EMAILS,
      (i) => `public/email-${i}.svg`,
      (texto) => `<svg viewBox="0 0 20 20"><text>${texto}</text></svg>\n`,
    ),
    ...umPorCaso(
      TEXTOS,
      (i) => `conteudo/item-${i}.ts`,
      (texto) => `export const texto = '${texto}';\n`,
    ),
  };
  const resultado = buscarAntes(LIMPOS);
  // Todos os arquivos do repositório, com o leia.txt: se o de um caso não for lido, a conta não
  // fecha, e nenhum caso do grupo passa. A conta sai também quando há achados: um texto acusado
  // derruba só o seu caso. O código 0 é dos casos com repositório próprio, logo abaixo.
  const TUDO_LIDO = ` ${Object.keys(LIMPOS).length + 1} arquivo(s) lido(s)`;

  it('aceita um componente e um módulo comuns', () => {
    const r = buscar(
      repositorio({
        'src/A.tsx': 'export const A = () => <p>oi</p>;\n',
        'src/a.ts': 'export const a = 1;\n',
      }),
    );
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('3 arquivo(s) lido(s)');
  });

  it.each(EMAILS.map((texto, i) => [texto, i] as const))(
    'aceita um .svg com %s, que não é e-mail fora da lista',
    (_texto, i) => {
      const r = resultado();
      expect(achadosDe(r.saida, `public/email-${i}.svg`)).toEqual([]);
      expect(r.saida).toContain(TUDO_LIDO);
    },
  );

  it.each(TEXTOS.map((texto, i) => [texto, i] as const))(
    'aceita %s, que não é telefone',
    (_texto, i) => {
      const r = resultado();
      expect(achadosDe(r.saida, `conteudo/item-${i}.ts`)).toEqual([]);
      expect(r.saida).toContain(TUDO_LIDO);
    },
  );

  it.each([
    'src/Caso.test.tsx',
    'src/secoes/caso.test.ts',
    'tests/metas/caso.test.ts',
    'processo/scripts/caso.test.mjs',
    'processo/hooks/caso.test.mjs',
  ])('aceita %s, um teste que roda', (arquivo) => {
    const r = buscar(repositorio({ [arquivo]: 'export {};\n' }));
    expect(r.codigo, r.saida).toBe(0);
  });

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

// Issue #122: o telefone no link de certificado de um host fora de HOSTS_DE_CERTIFICADO acusa,
// e a regra diz que o host precisa entrar na lista.
describe('buscas do piso: telefone em link de certificado (issue #122)', () => {
  it('acusa o id num link de um host fora da lista e diz que o host precisa entrar nela', () => {
    const linha = `https://outro.test/verify/${TELEFONE_SO_DIGITOS}`;
    const r = buscar(repositorio({ 'public/a.svg': `<svg><text>${linha}</text></svg>\n` }));
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(`public/a.svg:1: ${TELEFONE_EM_HOST_FORA_DA_LISTA};`);
  });

  it('aceita o id num link de um host da lista (controle)', () => {
    const linha = `https://certificados.test/verify/${TELEFONE_SO_DIGITOS}`;
    const r = buscar(repositorio({ 'public/a.svg': `<svg><text>${linha}</text></svg>\n` }));
    expect(r.codigo, r.saida).toBe(0);
  });
});
