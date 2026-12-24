// O currículo no build (R-12), no scripts/curriculo.mjs: a pasta sai da CONTEUDO, só entram os
// arquivos pt.pdf e en.pdf, e o que vai para o dist/ é só o que foi conferido. No fim, o npm run
// build de verdade, numa cópia do projeto: o PDF real não chega ao build das fixtures, o das
// fixtures não chega ao build do repositório, e a verificação de dados pessoais lê os dois. O
// telefone passa só no PDF de public/curriculo/ (issue #166), e um PDF em outra pasta de public/
// derruba o build (issue #159).
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  enderecosDosCurriculos,
  gravarCurriculos,
  lerCurriculos,
  pastaDoCurriculo,
  pdfsForaDoCurriculo,
  recusarPdfsForaDoCurriculo,
} from '../../scripts/curriculo.mjs';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';
import {
  EMAIL_DO_GIT_DE_TESTE,
  TELEFONE_FORMATADO,
  TELEFONE_SO_DIGITOS,
} from '../fixtures/contato';
import { criarPdf } from '../fixtures/documentos';

const PDF = '%PDF-1.4\n';
let raiz: string;

function escrever(caminho: string, conteudo: string | Buffer, base = raiz): void {
  mkdirSync(join(base, caminho, '..'), { recursive: true });
  writeFileSync(join(base, caminho), conteudo);
}

describe('a pasta do currículo', () => {
  it.each([
    ['conteudo', 'public/curriculo'],
    ['tests/fixtures/conteudo', 'tests/fixtures/curriculo'],
    ['outra', 'curriculo'],
  ])('com o conteúdo em %s, é %s', (conteudo, pasta) => {
    expect(pastaDoCurriculo(conteudo)).toBe(pasta);
  });

  it.each(['public/conteudo', 'Public/outra'])(
    'com o conteúdo em %s, falha: o PDF real iria para o build de outro conteúdo',
    (conteudo) => {
      expect(() => pastaDoCurriculo(conteudo)).toThrow(
        `CONTEUDO="${conteudo}": a pasta do conteúdo não pode ficar em public/`,
      );
    },
  );
});

describe('os arquivos da pasta', () => {
  beforeEach(() => {
    raiz = realpathSync(mkdtempSync(join(tmpdir(), 'curriculo-')));
  });
  afterEach(() => rmSync(raiz, { recursive: true, force: true }));

  const ler = () => lerCurriculos(raiz, 'public/curriculo');

  it('sem a pasta, não há currículo em nenhum idioma', () => {
    expect(ler()).toEqual({});
  });

  it('com a pasta vazia, ou só com arquivos escondidos do Finder, também não', () => {
    mkdirSync(join(raiz, 'public/curriculo'), { recursive: true });
    expect(ler()).toEqual({});

    escrever('public/curriculo/.DS_Store', 'x');
    expect(ler()).toEqual({});
  });

  it('devolve só o idioma que tem o arquivo, com o endereço dele', () => {
    escrever('public/curriculo/en.pdf', PDF);

    expect(ler()).toEqual({ en: Buffer.from(PDF) });
    expect(enderecosDosCurriculos(ler())).toEqual({ en: '/curriculo/en.pdf' });
  });

  it('com os dois arquivos, devolve os dois', () => {
    escrever('public/curriculo/pt.pdf', PDF);
    escrever('public/curriculo/en.pdf', PDF);

    expect(enderecosDosCurriculos(ler())).toEqual({
      pt: '/curriculo/pt.pdf',
      en: '/curriculo/en.pdf',
    });
  });

  it.each([
    ['um arquivo a mais', 'meu-curriculo.pdf'],
    ['o nome com outra caixa', 'PT.pdf'],
    ['a extensão com outra caixa', 'pt.PDF'],
    ['um arquivo que não é PDF', 'leia-me.txt'],
  ])('%s falha, dizendo o arquivo e o que fazer', (_caso, nome) => {
    escrever(`public/curriculo/${nome}`, PDF);

    expect(ler).toThrow(
      `public/curriculo/${nome}: a pasta do currículo só aceita os arquivos pt.pdf e en.pdf. Troque o nome ou apague.`,
    );
  });

  it('uma subpasta falha, mesmo com o nome de um idioma', () => {
    mkdirSync(join(raiz, 'public/curriculo/pt.pdf'), { recursive: true });

    expect(ler).toThrow('public/curriculo/pt.pdf: não é um arquivo comum');
  });

  it('um link simbólico no lugar do arquivo falha', () => {
    escrever('fora.pdf', PDF);
    mkdirSync(join(raiz, 'public/curriculo'), { recursive: true });
    symlinkSync(join(raiz, 'fora.pdf'), join(raiz, 'public/curriculo/pt.pdf'));

    expect(ler).toThrow('public/curriculo/pt.pdf: não é um arquivo comum');
  });

  it('um link simbólico no lugar da pasta falha', () => {
    escrever('fora/pt.pdf', PDF);
    mkdirSync(join(raiz, 'public'));
    symlinkSync(join(raiz, 'fora'), join(raiz, 'public/curriculo'));

    expect(ler).toThrow('public/curriculo: precisa ser uma pasta de verdade, sem link simbólico');
  });

  // No Mac, a pasta com outra caixa abriria do mesmo jeito; no CI, seria outra pasta, publicada
  // sem botão.
  it.each(['Curriculo', 'CURRICULO', 'currículo'])(
    'a pasta com o nome %s falha, dizendo o nome certo',
    (nome) => {
      escrever(`public/${nome}/pt.pdf`, PDF);

      expect(ler).toThrow(
        `public/${nome}: a pasta do currículo se chama "curriculo", em minúsculas e sem acento. Troque o nome.`,
      );
    },
  );

  it('um arquivo no lugar da pasta falha', () => {
    escrever('public/curriculo', PDF);

    expect(ler).toThrow('public/curriculo: precisa ser uma pasta de verdade');
  });

  it.each([
    ['vazio', ''],
    ['de texto', 'Meu currículo'],
    ['com algo antes do %PDF-', ` ${PDF}`],
  ])('um pt.pdf %s falha', (_caso, conteudo) => {
    escrever('public/curriculo/pt.pdf', conteudo);

    expect(ler).toThrow(
      'public/curriculo/pt.pdf: não começa com %PDF-. Exporte o PDF de novo e troque o arquivo.',
    );
  });

  it('a mensagem traz todos os problemas de uma vez', () => {
    escrever('public/curriculo/pt.pdf', 'texto');
    escrever('public/curriculo/outro.pdf', PDF);

    expect(ler).toThrow(/outro\.pdf: [^\n]+\n.*pt\.pdf: não começa/);
  });

  // Issue #159: o Vite copia public/ inteiro para o site.
  it.each([
    ['numa pasta de nome parecido', 'public/curriculos/pt.pdf', PDF],
    ['na raiz de public/', 'public/cv.pdf', PDF],
    ['com a extensão em maiúsculas', 'public/midia/cv.PDF', PDF],
    ['escondido', 'public/.cv.pdf', PDF],
    ['com outra extensão', 'public/midia/cv.txt', `texto antes\n${PDF}`],
    ['só com a extensão, em maiúsculas', 'public/cv.PDF', 'texto'],
    [
      'com o cabeçalho perto do fim do primeiro quilobyte',
      'public/a.bin',
      `${' '.repeat(1000)}${PDF}`,
    ],
  ])('um PDF %s falha, dizendo o arquivo', (_caso, arquivo, conteudo) => {
    escrever(arquivo, conteudo);

    expect(() => recusarPdfsForaDoCurriculo(raiz)).toThrow(`Tire de public/:\n${arquivo}`);
  });

  it('o erro não mostra um telefone que esteja no nome do arquivo', () => {
    escrever(`public/cv-${TELEFONE_SO_DIGITOS}.pdf`, PDF);
    escrever(`public/curriculo/cv-${TELEFONE_SO_DIGITOS}.pdf`, PDF);

    expect(() => recusarPdfsForaDoCurriculo(raiz)).toThrow('Tire de public/:\npublic/***');
    expect(ler).toThrow('public/curriculo/***: a pasta do currículo só aceita');
  });

  it('um link simbólico em public/, que pode levar a um PDF, falha', () => {
    escrever('fora/pt.pdf', PDF);
    mkdirSync(join(raiz, 'public'));
    symlinkSync(join(raiz, 'fora'), join(raiz, 'public/docs'));

    expect(() => recusarPdfsForaDoCurriculo(raiz)).toThrow('Tire de public/:\npublic/docs');
  });

  // Seguir os links leria pastas de fora do repositório e, num laço, não terminaria.
  it('um link simbólico é acusado sem ser seguido, mesmo em laço', () => {
    escrever('fora/extrato.pdf', PDF);
    mkdirSync(join(raiz, 'public'));
    symlinkSync('.', join(raiz, 'public/a'));
    symlinkSync('.', join(raiz, 'public/b'));
    symlinkSync(join(raiz, 'fora'), join(raiz, 'public/c'));

    expect(pdfsForaDoCurriculo(raiz)).toEqual(['public/a', 'public/b', 'public/c']);
  });

  it('sem PDF fora da pasta, ou sem public/, não falha (controle)', () => {
    expect(() => recusarPdfsForaDoCurriculo(raiz)).not.toThrow();

    escrever('public/curriculo/pt.pdf', PDF);
    escrever('public/fontes/OFL.txt', 'licença');

    expect(() => recusarPdfsForaDoCurriculo(raiz)).not.toThrow();
  });

  it('no dist/ fica só o que foi lido: o que o Vite copiou de public/ sai', () => {
    escrever('dist/index.html', 'página');
    escrever('dist/curriculo/en.pdf', 'copiado de public/');
    escrever('dist/curriculo/outro.pdf', 'copiado de public/');

    gravarCurriculos(raiz, { pt: Buffer.from(PDF) });

    expect(readdirSync(join(raiz, 'dist/curriculo'))).toEqual(['pt.pdf']);
    expect(readFileSync(join(raiz, 'dist/curriculo/pt.pdf'), 'utf8')).toBe(PDF);
    expect(readFileSync(join(raiz, 'dist/index.html'), 'utf8')).toBe('página');
  });

  it('sem currículo, o dist/ fica sem a pasta', () => {
    escrever('dist/curriculo/pt.pdf', 'copiado de public/');

    gravarCurriculos(raiz, {});

    expect(existsSync(join(raiz, 'dist/curriculo'))).toBe(false);
  });

  it('um dist/ que é link simbólico falha, e nada é apagado no destino dele', () => {
    escrever('fora/curriculo/pt.pdf', 'de outra pasta');
    symlinkSync(join(raiz, 'fora'), join(raiz, 'dist'));

    expect(() => gravarCurriculos(raiz, {})).toThrow('o dist/ não é a pasta do build');
    expect(readFileSync(join(raiz, 'fora/curriculo/pt.pdf'), 'utf8')).toBe('de outra pasta');
  });

  it('um dist/curriculo que é link simbólico sai, e o destino dele fica', () => {
    escrever('fora/pt.pdf', 'de outra pasta');
    mkdirSync(join(raiz, 'dist'));
    symlinkSync(join(raiz, 'fora'), join(raiz, 'dist/curriculo'));

    gravarCurriculos(raiz, { pt: Buffer.from(PDF) });

    expect(readFileSync(join(raiz, 'fora/pt.pdf'), 'utf8')).toBe('de outra pasta');
    expect(readFileSync(join(raiz, 'dist/curriculo/pt.pdf'), 'utf8')).toBe(PDF);
  });
});

describe('npm run build com o currículo', () => {
  const REAL = criarPdf({ paginas: [['Ivy Gabriel', 'PDF plantado em public']] });
  const COM_TELEFONE = criarPdf({
    paginas: [['Ivy Gabriel', TELEFONE_FORMATADO]],
    textoDasPaginas: 'comprimido',
  });
  const DO_REPOSITORIO = { ...PREVIA, CONTEUDO: '' };
  let projeto: Projeto;
  let dasFixtures: Buffer;

  const noDist = (arquivo: string) => join(projeto.raiz, 'dist', arquivo);
  const lerDoDist = (arquivo: string) => readFileSync(noDist(arquivo));
  function construir(variaveis: Record<string, string>): void {
    const r = projeto.npmRun('build', variaveis);
    expect(r.codigo, r.saida).toBe(0);
  }

  // O dados-pessoais.mjs lista os arquivos pelo git: a cópia vira um repositório.
  beforeAll(() => {
    projeto = copiarProjeto();
    // O PDF real, quando houver, não entra nos casos: cada um põe o seu.
    rmSync(join(projeto.raiz, 'public/curriculo'), { recursive: true, force: true });
    spawnSync('cp', ['-R', resolve('conteudo'), projeto.raiz]);
    projeto.escrever('.gitignore', 'node_modules\ndist/\ndist-ssr/\n');
    const r = spawnSync('git', ['init', '-q'], { cwd: projeto.raiz, encoding: 'utf8' });
    if (r.status !== 0) throw new Error(r.stderr);
    dasFixtures = readFileSync(join(projeto.raiz, 'tests/fixtures/curriculo/pt.pdf'));
  });
  afterAll(() => projeto.remover());
  afterEach(() => {
    rmSync(join(projeto.raiz, 'public/curriculo'), { recursive: true, force: true });
    writeFileSync(join(projeto.raiz, 'tests/fixtures/curriculo/pt.pdf'), dasFixtures);
  });

  it('com as fixtures, um PDF plantado em public/curriculo/ não chega ao dist/', () => {
    escrever('public/curriculo/pt.pdf', REAL, projeto.raiz);
    escrever('public/curriculo/en.pdf', REAL, projeto.raiz);

    construir(PREVIA);

    expect(readdirSync(noDist('curriculo'))).toEqual(['pt.pdf']);
    expect(lerDoDist('curriculo/pt.pdf').equals(dasFixtures)).toBe(true);
    expect(lerDoDist('en/index.html').toString()).not.toContain('/curriculo/');
  });

  it('sem a CONTEUDO, o PDF das fixtures não chega ao dist/', () => {
    construir(DO_REPOSITORIO);

    expect(existsSync(noDist('curriculo'))).toBe(false);
    expect(lerDoDist('pt/index.html').toString()).not.toContain('/curriculo/');
  });

  // Controle dos dois acima: o PDF de public/curriculo/ chega quando é ele que vale.
  it('sem a CONTEUDO, o PDF de public/curriculo/ chega ao dist/, só no idioma dele', () => {
    escrever('public/curriculo/en.pdf', REAL, projeto.raiz);

    construir(DO_REPOSITORIO);

    expect(readdirSync(noDist('curriculo'))).toEqual(['en.pdf']);
    expect(lerDoDist('curriculo/en.pdf').equals(REAL)).toBe(true);
    expect(lerDoDist('en/index.html').toString()).toContain('href="/curriculo/en.pdf"');
    expect(lerDoDist('pt/index.html').toString()).not.toContain('/curriculo/');
  });

  it.each([
    ['do repositório', DO_REPOSITORIO],
    ['das fixtures', PREVIA],
  ])(
    'um arquivo a mais em public/curriculo/ derruba o build %s, e nada fica no dist/',
    (_caso, variaveis) => {
      escrever('public/curriculo/outro.pdf', REAL, projeto.raiz);

      const r = projeto.npmRun('build', variaveis);

      expect(r.codigo, r.saida).toBe(1);
      expect(r.saida).toContain('public/curriculo/outro.pdf: a pasta do currículo só aceita');
      expect(existsSync(noDist(''))).toBe(false);
    },
  );

  it('um link quebrado no lugar do PDF derruba o build com a mensagem que diz o que fazer', () => {
    mkdirSync(join(projeto.raiz, 'public/curriculo'), { recursive: true });
    symlinkSync('nao-existe.pdf', join(projeto.raiz, 'public/curriculo/pt.pdf'));

    const r = projeto.npmRun('build', DO_REPOSITORIO);

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('public/curriculo/pt.pdf: não é um arquivo comum');
  });

  it('um build que falha depois da cópia de public/ não deixa o PDF no dist/', () => {
    escrever('public/curriculo/pt.pdf', REAL, projeto.raiz);

    // A trava da produção: as fixtures não vão para um domínio de verdade.
    const r = projeto.npmRun('build', { ...PRODUCAO, SITE_URL: 'https://exemplo.com' });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('CONTEUDO');
    expect(existsSync(noDist(''))).toBe(false);
  });

  it.each([
    ['do repositório', DO_REPOSITORIO],
    ['das fixtures', PREVIA],
  ])('um PDF em outra pasta de public/ derruba o build %s (issue #159)', (_caso, variaveis) => {
    escrever('public/curriculos/pt.pdf', REAL, projeto.raiz);

    const r = projeto.npmRun('build', variaveis);
    rmSync(join(projeto.raiz, 'public/curriculos'), { recursive: true });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('Tire de public/:\npublic/curriculos/pt.pdf');
    expect(existsSync(noDist(''))).toBe(false);
  });

  it('a verificação de dados pessoais acusa o telefone no PDF do build das fixtures', () => {
    escrever('tests/fixtures/curriculo/pt.pdf', COM_TELEFONE, projeto.raiz);
    construir(PREVIA);

    const r = projeto.npmRun('check:dados-pessoais');

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toMatch(/dist\/curriculo\/pt\.pdf \(página 1\).*telefone/);
  });

  // A prova da issue #166: o que a T18 vai fazer, com um PDF fictício. O PDF entra num commit, e
  // o build e as quatro verificações passam.
  it('o telefone no PDF de public/curriculo/ passa no build, na árvore e no histórico', () => {
    const git = (...args: string[]) => {
      const r = spawnSync('git', args, { cwd: projeto.raiz, encoding: 'utf8' });
      if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
    };
    const rodar = (script: string, ...args: string[]) => {
      const r = spawnSync(process.execPath, [resolve(`scripts/${script}.mjs`), ...args], {
        cwd: projeto.raiz,
        encoding: 'utf8',
      });
      return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
    };
    git('config', 'user.name', 'Teste');
    git('config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
    git('add', '-A');
    git('commit', '-qm', 'base');
    git('branch', 'base');
    escrever('public/curriculo/pt.pdf', COM_TELEFONE, projeto.raiz);
    escrever('public/curriculo/en.pdf', COM_TELEFONE, projeto.raiz);
    git('add', '-A');
    git('commit', '-qm', 'currículo');
    construir(DO_REPOSITORIO);

    const conferencias = [
      projeto.npmRun('check:build', DO_REPOSITORIO),
      projeto.npmRun('check:dados-pessoais'),
      rodar('dados-pessoais', 'historico', '--base', 'base'),
      rodar('segredos', 'dir'),
      rodar('segredos', 'historico', '--base', 'base'),
    ];

    expect(conferencias.filter(({ codigo }) => codigo !== 0)).toEqual([]);
    // Os dois de public/, os dois do dist/ e o das fixtures.
    expect(conferencias[1]?.saida).toContain('5 PDF(s)');
    expect(conferencias[2]?.saida).toContain('2 PDF(s)');
    expect(readFileSync(noDist('curriculo/en.pdf'))).toEqual(COM_TELEFONE);
  }, 60_000);

  it('controle: com o PDF limpo das fixtures, a verificação passa e o leu', () => {
    construir(PREVIA);

    const r = projeto.npmRun('check:dados-pessoais');

    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 PDF(s)');
  });
});
