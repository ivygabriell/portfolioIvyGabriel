// Sincronia entre o .gitleaks.toml e scripts/regras-do-piso.mjs (CONSTRAINTS.md,
// "Segredos"): as expressões de contato são o mesmo texto nos dois, e cada caminho
// que o [[allowlists]] do .gitleaks.toml deixa de fora é acusado pelas buscas do
// piso quando está no Git. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  FONTE_DO_CERTIFICADO,
  FONTE_DO_NUMERO_DE_CERTIFICADO,
  REGRAS_DE_CONTATO,
} from '../../scripts/regras-do-piso.mjs';
import { EMAIL_DO_GIT_DE_TESTE } from '../fixtures/contato';

const CONFIG = readFileSync(resolve('.gitleaks.toml'), 'utf8');
const BUSCAS = resolve('scripts/buscas-do-piso.mjs');
const pastas: string[] = [];

// A expressão da regra `id`, como está no .gitleaks.toml.
function regexDoGitleaks(id: string): string | undefined {
  const bloco = CONFIG.split('[[rules]]').find((trecho) => trecho.includes(`id = "${id}"`));
  return bloco?.match(/^regex = '''(.*)'''$/m)?.[1];
}

// A expressão da lista permitida `descricao`, como está no .gitleaks.toml.
function listaDoGitleaks(descricao: string): string | undefined {
  const bloco = CONFIG.split('[[rules.allowlists]]').find((trecho) =>
    trecho.includes(`description = "${descricao}"`),
  );
  return bloco?.match(/^regexes = \['''(.*)'''\]$/m)?.[1];
}

// As linhas de chave da lista permitida `descricao`, sem os comentários, até o próximo bloco.
function linhasDaLista(descricao: string): string[] {
  const bloco =
    CONFIG.split('[[rules.allowlists]]').find((trecho) =>
      trecho.includes(`description = "${descricao}"`),
    ) ?? '';
  return (bloco.split('\n[[')[0] ?? '')
    .split('\n')
    .map((linha) => linha.trim())
    .filter((linha) => linha !== '' && !linha.startsWith('#'));
}

// As descrições das listas permitidas da regra `id`, como estão no .gitleaks.toml.
function listasDaRegra(id: string): string[] {
  const bloco = CONFIG.split('[[rules]]').find((trecho) => trecho.includes(`id = "${id}"`)) ?? '';
  return bloco
    .split('[[rules.allowlists]]')
    .slice(1)
    .map((trecho) => trecho.match(/^description = "(.*)"$/m)?.[1] ?? '');
}

// Os caminhos do [[allowlists]] global, como expressões.
function caminhosDeixadosDeFora(): string[] {
  const bloco = CONFIG.slice(CONFIG.indexOf('[[allowlists]]'));
  const lista = bloco.slice(
    bloco.indexOf('paths = ['),
    bloco.indexOf(']\n', bloco.indexOf('paths = [')),
  );
  return [...lista.matchAll(/'''(.+?)'''/g)].map((achado) => achado[1] ?? '');
}

// Um caminho de exemplo que a expressão aceita: "^dist/" vira "dist/exemplo.txt".
function exemplo(expressao: string): string {
  const caminho = expressao.replace(/^\^/, '').replace(/\$$/, '').replace(/\\\./g, '.');
  return caminho.endsWith('/') ? `${caminho}exemplo.txt` : caminho;
}

function git(raiz: string, ...args: string[]): void {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
}

afterAll(() => {
  for (const pasta of pastas.splice(0)) rmSync(pasta, { recursive: true, force: true });
});

describe('sincronia do .gitleaks.toml com as buscas do piso', () => {
  it.each(REGRAS_DE_CONTATO.map((regra) => [regra.id, regra.fonte]))(
    'a expressão de %s é a mesma nos dois',
    (id, fonte) => {
      expect(regexDoGitleaks(id)).toBe(fonte);
    },
  );

  // Issue #122: o link de certificado em que o telefone passa é o mesmo nos dois, com a mesma
  // lista de hosts (scripts/link-de-certificado.mjs).
  it('a lista permitida do link de certificado é a mesma nos dois', () => {
    expect(listaDoGitleaks('Link de certificado de um host da lista')).toBe(FONTE_DO_CERTIFICADO);
  });

  it('a lista permitida do número de certificado é a mesma nos dois', () => {
    expect(listaDoGitleaks('Número de certificado')).toBe(FONTE_DO_NUMERO_DE_CERTIFICADO);
  });

  // Revisão do PR #138: uma chave a mais na lista (stopwords, paths, condition) ou outro
  // regexTarget afrouxaria o gitleaks sem mudar as buscas do piso.
  it('a lista permitida do link de certificado não tem outras chaves no .gitleaks.toml', () => {
    expect(linhasDaLista('Link de certificado de um host da lista')).toEqual([
      'description = "Link de certificado de um host da lista"',
      'regexTarget = "match"',
      `regexes = ['''${FONTE_DO_CERTIFICADO}''']`,
    ]);
  });

  it('a lista permitida do número de certificado não tem outras chaves no .gitleaks.toml', () => {
    expect(linhasDaLista('Número de certificado')).toEqual([
      'description = "Número de certificado"',
      'regexTarget = "match"',
      `regexes = ['''${FONTE_DO_NUMERO_DE_CERTIFICADO}''']`,
    ]);
  });

  // Uma lista permitida a mais numa regra de telefone afrouxaria o gitleaks sem mudar as
  // buscas do piso.
  it('as regras de telefone não têm outras listas permitidas no .gitleaks.toml', () => {
    expect(listasDaRegra('telefone-br')).toEqual([
      'Período de mês e anos',
      'Número de certificado',
    ]);
    expect(listasDaRegra('telefone-br-certificado')).toEqual([
      'Link de certificado de um host da lista',
    ]);
  });

  it('o .gitleaks.toml não tem regra de contato que as buscas não conheçam', () => {
    const ids = [...CONFIG.matchAll(/^id = "(.+)"$/gm)].map((achado) => achado[1]);
    expect(ids.sort()).toEqual(REGRAS_DE_CONTATO.map((regra) => regra.id).sort());
  });

  it('cada caminho deixado de fora pelo gitleaks é acusado pelas buscas quando está no Git', () => {
    const expressoes = caminhosDeixadosDeFora();
    expect(expressoes.length).toBeGreaterThan(0);
    const raiz = mkdtempSync(join(tmpdir(), 'sincronia-'));
    pastas.push(raiz);
    git(raiz, 'init', '-q');
    git(raiz, 'config', 'user.name', 'Teste');
    git(raiz, 'config', 'user.email', EMAIL_DO_GIT_DE_TESTE);
    writeFileSync(join(raiz, 'leia.txt'), 'início\n');
    const exemplos = expressoes.map(exemplo);
    exemplos.forEach((caminho, i) => {
      expect(new RegExp(expressoes[i] ?? '').test(caminho), caminho).toBe(true);
      mkdirSync(join(raiz, caminho, '..'), { recursive: true });
      writeFileSync(join(raiz, caminho), 'gerado\n');
    });
    git(raiz, 'add', '-f', '-A');
    git(raiz, 'commit', '-qm', 'gerados');

    const r = spawnSync(process.execPath, [BUSCAS], { cwd: raiz, encoding: 'utf8' });
    const saida = `${r.stdout}${r.stderr}`;

    expect(r.status, saida).toBe(1);
    for (const caminho of exemplos)
      expect(saida).toContain(`${caminho}: rastreado pelo Git numa pasta gerada`);
  });
});
