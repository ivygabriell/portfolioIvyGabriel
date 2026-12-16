// Prova da linha "Segredos" no histórico do PR: o gitleaks varre os commits da base
// até o HEAD, inclusive um segredo que entrou e saiu dentro do PR, um segredo que
// só existe no commit de merge e um escondido por um .gitattributes com -diff. Os
// caminhos tocados não podem estar numa pasta gerada, e as expressões de contato
// cobrem os arquivos que o gitleaks pula (.svg). A saída nunca mostra o valor.
// Intervalo vazio, base ausente e .gitleaksignore falham. Apagar ou enfraquecer
// este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EMAIL_DO_GIT_DE_TESTE,
  NUMERO_RESERVADO,
  TELEFONE_E164,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
  TOKEN_GITHUB_FALSO,
} from '../fixtures/contato';

const SCRIPT = resolve('scripts/segredos.mjs');
const repositorios: string[] = [];

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

function commitar(raiz: string, arquivo: string, conteudo: string): void {
  mkdirSync(join(raiz, arquivo, '..'), { recursive: true });
  writeFileSync(join(raiz, arquivo), conteudo);
  git(raiz, 'add', '-f', '-A');
  git(raiz, 'commit', '-qm', `muda ${arquivo}`);
}

// Repositório com um commit na branch "base" e a branch "trabalho" por cima.
function novoRepositorio(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'historico-'));
  repositorios.push(raiz);
  git(raiz, 'init', '-q', '-b', 'base');
  git(raiz, 'config', 'user.name', 'Teste');
  git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
  commitar(raiz, 'leia.txt', 'início\n');
  git(raiz, 'switch', '-qc', 'trabalho');
  return raiz;
}

function varrerHistorico(raiz: string, base: string): { codigo: number | null; saida: string } {
  const r = spawnSync(process.execPath, [SCRIPT, 'historico', '--base', base], {
    cwd: raiz,
    encoding: 'utf8',
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of repositorios.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('segredos no histórico do PR', () => {
  it('acha um telefone que entrou e saiu dentro do PR', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'contato.txt', `fone ${TELEFONE_E164}\n`);
    commitar(raiz, 'contato.txt', 'fone removido\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
    expect(r.saida).not.toContain(TELEFONE_E164);
    expect(r.saida).not.toContain(TELEFONE_SO_DIGITOS);
  });

  it('acha um telefone escondido por um .gitattributes com -diff', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'src/.gitattributes', '* -diff\n');
    commitar(raiz, 'src/contato.txt', `fone ${TELEFONE_E164}\n`);
    commitar(raiz, 'src/contato.txt', 'fone removido\n');
    // O git lê o .gitattributes da árvore de trabalho: ele fica no HEAD.

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164 em src/contato.txt');
    expect(r.saida).toContain('src/.gitattributes');
    expect(r.saida).not.toContain(TELEFONE_E164);
  });

  it('o gitleaks acha um token escondido por um .gitattributes com binary', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'src/.gitattributes', '*.txt binary\n');
    commitar(raiz, 'src/config.txt', `chave ${TOKEN_GITHUB_FALSO}\n`);
    commitar(raiz, 'src/config.txt', 'chave removida\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('github-pat em src/config.txt');
    expect(r.saida).not.toContain(TOKEN_GITHUB_FALSO);
  });

  it.each(['dist/contato.txt', 'pacote/node_modules/dep/index.js', '.eslintcache'])(
    'acha %s, gerado, que entrou com git add -f e saiu no commit seguinte',
    (arquivo) => {
      const raiz = novoRepositorio();
      commitar(raiz, arquivo, `fone ${TELEFONE_FORMATADO}\n`);
      git(raiz, 'rm', '-q', arquivo);
      git(raiz, 'commit', '-qm', 'tira o arquivo gerado');

      const r = varrerHistorico(raiz, 'base');

      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain(
        `caminho-proibido (pasta ou arquivo gerado, que o gitleaks não varre) em ${arquivo}`,
      );
    },
  );

  it('acha um .gitleaksignore que entrou e saiu dentro do PR', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'src/.gitleaksignore', 'abc:contato.txt:telefone-e164:1\n');
    git(raiz, 'rm', '-q', 'src/.gitleaksignore');
    git(raiz, 'commit', '-qm', 'tira o arquivo');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('src/.gitleaksignore');
  });

  it('acha um telefone num .svg, que o gitleaks pula, comitado e depois removido', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'public/logo.svg', `<svg><text>${TELEFONE_FORMATADO}</text></svg>\n`);
    git(raiz, 'rm', '-q', 'public/logo.svg');
    git(raiz, 'commit', '-qm', 'tira o logo');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br em public/logo.svg:1');
    expect(r.saida).not.toContain(TELEFONE_FORMATADO);
  });

  it('acha um telefone num .svg com -diff no .gitattributes da raiz', () => {
    const raiz = novoRepositorio();
    commitar(raiz, '.gitattributes', '*.svg -diff\n');
    commitar(raiz, 'public/logo.svg', `<svg><text>${TELEFONE_FORMATADO}</text></svg>\n`);
    commitar(raiz, 'public/logo.svg', '<svg></svg>\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br em public/logo.svg:1');
    expect(r.saida).not.toContain(TELEFONE_FORMATADO);
  });

  // Uma linha adicionada com o texto "++ /dev/null" aparece como "+++ /dev/null" no
  // git log -p; não pode ser lida como cabeçalho e encerrar a leitura do arquivo.
  it('lê o resto do arquivo depois de uma linha "++ /dev/null"', () => {
    const raiz = novoRepositorio();
    const svg = `<svg>\n++ /dev/null\n<text>${TELEFONE_FORMATADO}</text>\n</svg>\n`;
    commitar(raiz, 'public/logo.svg', svg);
    git(raiz, 'rm', '-q', 'public/logo.svg');
    git(raiz, 'commit', '-qm', 'tira o logo');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br em public/logo.svg:3');
  });

  it('uma linha "++ b/tests/fixtures/x" não leva a exceção das fixtures', () => {
    const raiz = novoRepositorio();
    const svg = `<svg>\n++ b/tests/fixtures/x\n<text>+${NUMERO_RESERVADO}</text>\n</svg>\n`;
    commitar(raiz, 'public/a.svg', svg);

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164 em public/a.svg:3');
  });

  it('lê o caminho com espaço, que o git escreve com uma tabulação no fim', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'public/logo novo.svg', `<svg><text>${TELEFONE_FORMATADO}</text></svg>\n`);

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-br em public/logo novo.svg:1 (commit');
  });

  it('acha um telefone que só existe no commit de merge e saiu depois', () => {
    const raiz = novoRepositorio();
    git(raiz, 'switch', '-qc', 'lateral', 'base');
    commitar(raiz, 'lateral.txt', 'lado\n');
    git(raiz, 'switch', '-q', 'trabalho');
    commitar(raiz, 'trabalho.txt', 'trabalho\n');
    git(raiz, 'merge', '-q', '--no-ff', '--no-commit', 'lateral');
    writeFileSync(join(raiz, 'contato.txt'), `fone ${TELEFONE_E164}\n`);
    git(raiz, 'add', '-A');
    git(raiz, 'commit', '-qm', 'merge com o telefone');
    commitar(raiz, 'contato.txt', 'fone removido\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('telefone-e164');
  });

  it('passa com commits limpos', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'soma.txt', 'a + b\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 commit');
  });

  it('falha quando o intervalo está vazio', () => {
    const raiz = novoRepositorio();

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('vazio');
  });

  it('falha quando a base não existe', () => {
    const raiz = novoRepositorio();
    commitar(raiz, 'soma.txt', 'a + b\n');

    const r = varrerHistorico(raiz, 'origin/main');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não existe');
  });

  it('falha quando o repositório tem um .gitleaksignore', () => {
    const raiz = novoRepositorio();
    commitar(raiz, '.gitleaksignore', 'abc:contato.txt:telefone-e164:1\n');

    const r = varrerHistorico(raiz, 'base');

    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('.gitleaksignore');
  });
});
