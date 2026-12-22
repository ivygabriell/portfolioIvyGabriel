// Prova do scripts/soma-do-dist.mjs: a soma que o job das verificações grava de cada dist/
// aprovado acusa, no job de tela, qualquer arquivo trocado, novo (inclusive escondido),
// apagado ou renomeado no artefato baixado. As permissões, que o artefato não guarda, e o
// lugar da pasta não contam. Um link na pasta falha antes da soma, para o artefato nunca
// levar o arquivo para onde ele aponta.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  renameSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/soma-do-dist.mjs');
const pastas: string[] = [];

function dist(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'soma-do-dist-'));
  pastas.push(raiz);
  const arquivos: Record<string, string> = {
    'dist/index.html': '<!doctype html><title>prova</title>',
    'dist/_headers': '/*\n  X-Frame-Options: DENY\n',
    'dist/assets/site.js': 'console.log(1);',
    'dist/pt/index.html': '<!doctype html><title>pt</title>',
  };
  for (const [caminho, conteudo] of Object.entries(arquivos)) {
    mkdirSync(join(raiz, caminho, '..'), { recursive: true });
    writeFileSync(join(raiz, caminho), conteudo);
  }
  return join(raiz, 'dist');
}

function rodar(pasta: string, args: string[] = [], soma = '') {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8',
    env: { ...process.env, PASTA_DO_DIST: pasta, SOMA_DO_DIST: soma },
  });
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

function somaDe(pasta: string): string {
  const r = rodar(pasta);
  expect(r.codigo, r.saida).toBe(0);
  const [, soma = ''] = /^soma=([0-9a-f]{64})$/m.exec(r.saida) ?? [];
  expect(soma).not.toBe('');
  return soma;
}

afterEach(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

// O trecho de um arquivo no que é somado: o caminho, o tamanho em bytes e o conteúdo.
const trecho = (caminho: string, conteudo: string) =>
  `F ${caminho}\0${Buffer.byteLength(conteudo)}\0${conteudo}`;

describe('soma do dist: o que passa', () => {
  // O formato inteiro, calculado aqui: o tamanho de cada arquivo e os dois separadores
  // impedem que dois dist/ diferentes deem a mesma soma.
  it('a soma é a SHA-256 do caminho, do tamanho e do conteúdo de cada arquivo, pela ordem dos nomes', () => {
    const esperada = createHash('sha256')
      .update(trecho('_headers', '/*\n  X-Frame-Options: DENY\n'))
      .update(trecho('assets/site.js', 'console.log(1);'))
      .update(trecho('index.html', '<!doctype html><title>prova</title>'))
      .update(trecho('pt/index.html', '<!doctype html><title>pt</title>'))
      .digest('hex');
    expect(somaDe(dist())).toBe(esperada);
  });

  it('o mesmo dist/', () => {
    const pasta = dist();
    const r = rodar(pasta, ['conferir'], somaDe(pasta));
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('igual ao que a conferência aprovou');
  });

  it('o dist/ copiado para outra pasta, como o artefato baixado em outro job', () => {
    const pasta = dist();
    const soma = somaDe(pasta);
    const copia = join(pasta, '..', 'baixado');
    cpSync(pasta, copia, { recursive: true });
    const r = rodar(copia, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(0);
  });

  it('as permissões trocadas, que o artefato não guarda', () => {
    const pasta = dist();
    const soma = somaDe(pasta);
    chmodSync(join(pasta, 'assets/site.js'), 0o755);
    const r = rodar(pasta, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(0);
  });
});

describe('soma do dist: o que falha', () => {
  it.each([
    [
      'um arquivo trocado, com o mesmo tamanho',
      (pasta: string) => writeFileSync(join(pasta, 'assets/site.js'), 'console.log(2);'),
    ],
    ['um arquivo novo', (pasta: string) => writeFileSync(join(pasta, 'assets/outro.js'), '')],
    ['um arquivo escondido novo', (pasta: string) => writeFileSync(join(pasta, '.escondido'), '')],
    ['um arquivo apagado', (pasta: string) => rmSync(join(pasta, 'pt/index.html'))],
    [
      'um arquivo renomeado',
      (pasta: string) => renameSync(join(pasta, '_headers'), join(pasta, '_headers2')),
    ],
    [
      'um arquivo movido de pasta',
      (pasta: string) => renameSync(join(pasta, 'pt/index.html'), join(pasta, 'pt.html')),
    ],
    [
      'uma pasta renomeada, com os mesmos arquivos',
      (pasta: string) => renameSync(join(pasta, 'pt'), join(pasta, 'pu')),
    ],
    [
      'um arquivo novo numa pasta escondida',
      (pasta: string) => {
        mkdirSync(join(pasta, '.well-known'));
        writeFileSync(join(pasta, '.well-known/x.txt'), 'x');
      },
    ],
  ])('%s', (_caso, mudar) => {
    const pasta = dist();
    const soma = somaDe(pasta);
    mudar(pasta);
    const r = rodar(pasta, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o dist/ mudou depois da conferência');
  });

  it.each([
    ['um link para um arquivo de fora', '/etc/hosts'],
    ['um link para um arquivo de dentro', 'index.html'],
  ])('%s, já na soma, para o artefato não levar o destino', (_caso, destino) => {
    const pasta = dist();
    symlinkSync(destino, join(pasta, 'assets/link'));
    const r = rodar(pasta);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('assets/link');
    expect(r.saida).not.toContain('soma=');
  });

  it('a soma emendada: o arquivo seguinte colado no conteúdo do anterior', () => {
    const pasta = dist();
    writeFileSync(join(pasta, 'assets/a.js'), 'A');
    writeFileSync(join(pasta, 'assets/b.js'), 'B');
    const soma = somaDe(pasta);
    rmSync(join(pasta, 'assets/b.js'));
    // Sem o tamanho, o fluxo "F assets/a.js\0A" + "F assets/b.js\0B" seria o mesmo.
    writeFileSync(join(pasta, 'assets/a.js'), 'AF assets/b.js\0B');
    const r = rodar(pasta, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
  });

  it('uma soma no formato certo que difere só no primeiro caractere', () => {
    const pasta = dist();
    const soma = somaDe(pasta);
    const outra = `${soma.startsWith('0') ? '1' : '0'}${soma.slice(1)}`;
    const r = rodar(pasta, ['conferir'], outra);
    expect(r.codigo, r.saida).toBe(2);
  });

  it('uma soma no formato certo que difere só no último caractere', () => {
    const pasta = dist();
    const soma = somaDe(pasta);
    const outra = `${soma.slice(0, -1)}${soma.endsWith('0') ? '1' : '0'}`;
    const r = rodar(pasta, ['conferir'], outra);
    expect(r.codigo, r.saida).toBe(2);
    // A divergência não sai como erro de leitura: a conferência rodou e reprovou.
    expect(r.saida).toContain('o dist/ mudou depois da conferência');
    expect(r.saida).not.toContain('não deu para conferir');
  });

  it('a própria pasta como link para um dist/ de verdade', () => {
    const pasta = dist();
    const link = join(pasta, '..', 'link-do-dist');
    symlinkSync(pasta, link);
    const r = rodar(link);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é uma pasta (link?)');
    expect(r.saida).not.toContain('soma=');
  });

  // Com a barra, o sistema seguiria o link antes de o script olhar a pasta.
  it.each(['/', '/.'])('a própria pasta como link, com "%s" no fim', (fim) => {
    const pasta = dist();
    const link = join(pasta, '..', 'link-do-dist');
    symlinkSync(pasta, link);
    const r = rodar(`${link}${fim}`);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é uma pasta (link?)');
    expect(r.saida).not.toContain('soma=');
  });

  it('um link na conferência', () => {
    const pasta = dist();
    const soma = somaDe(pasta);
    symlinkSync('index.html', join(pasta, 'link.html'));
    const r = rodar(pasta, ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('link.html');
  });

  it.each([
    ['sem a soma gravada', ''],
    ['com uma soma que não é SHA-256', 'abc'],
  ])('%s', (_caso, soma) => {
    const r = rodar(dist(), ['conferir'], soma);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SOMA_DO_DIST');
  });

  it('sem a pasta', () => {
    const pasta = dist();
    rmSync(pasta, { recursive: true });
    const r = rodar(pasta);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).not.toContain('soma=');
  });

  it('sem a variável da pasta', () => {
    const r = rodar('');
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('PASTA_DO_DIST');
  });

  it('uma pasta vazia', () => {
    const pasta = dist();
    rmSync(pasta, { recursive: true });
    mkdirSync(pasta);
    const r = rodar(pasta);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).not.toContain('soma=');
  });

  it('um modo desconhecido', () => {
    const r = rodar(dist(), ['gravar']);
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('modo desconhecido');
  });
});
