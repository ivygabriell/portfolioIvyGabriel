// Prova da linha "Dependências" do CONSTRAINTS.md: o scripts/vulnerabilidades.mjs barra
// CVSS 7 ou mais e entrada sem nota, deixa passar o que está abaixo e falha quando o
// osv-scanner erra, não lê o package-lock.json inteiro ou não acha a vulnerabilidade do
// controle. Aqui o osv-scanner é falso, com a saída no formato do de verdade, para o teste
// não depender da rede. O de verdade roda no CI, e o controle com o minimist 1.2.5 faz
// parte de toda execução. Apagar ou enfraquecer este teste é mudança de regra.
import { spawnSync } from 'node:child_process';
import {
  chmodSync,
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve('scripts/vulnerabilidades.mjs');
const pastas: string[] = [];

interface Pacote {
  package: { name: string; version: string };
  dependency_groups?: string[];
  groups?: Array<{ ids: string[]; max_severity?: string }>;
  vulnerabilities?: Array<{ id: string }>;
}

interface Saida {
  codigo: number;
  pacotes?: Pacote[];
  texto?: string;
  stderr?: string;
}

function pasta(): string {
  const raiz = mkdtempSync(join(tmpdir(), 'vulnerabilidades-'));
  pastas.push(raiz);
  return raiz;
}

// Um pacote com uma vulnerabilidade da nota pedida ('' quando a base não traz a nota).
function comNota(name: string, nota: string, grupo?: string): Pacote {
  return {
    package: { name, version: '1.0.0' },
    ...(grupo ? { dependency_groups: [grupo] } : {}),
    groups: [{ ids: [`GHSA-${name}`], max_severity: nota }],
    vulnerabilities: [{ id: `GHSA-${name}` }],
  };
}

function limpo(name: string): Pacote {
  return { package: { name, version: '1.0.0' } };
}

const CONTROLE_ACHADO: Saida = {
  codigo: 1,
  pacotes: [
    {
      package: { name: 'minimist', version: '1.2.5' },
      groups: [{ ids: ['GHSA-xvch-5gv4-984h'], max_severity: '9.8' }],
      vulnerabilities: [{ id: 'GHSA-xvch-5gv4-984h' }],
    },
  ],
};

// Um osv-scanner falso: responde uma coisa para o controle e outra para o projeto.
function osvFalso(projeto: Saida, controle: Saida): string {
  const caminho = join(pasta(), 'osv-falso');
  writeFileSync(
    caminho,
    `#!${process.execPath}
const fs = require('node:fs');
const valor = (nome) => process.argv[process.argv.indexOf(nome) + 1];
const alvo = valor('-r');
const lock = JSON.parse(fs.readFileSync(alvo + '/package-lock.json', 'utf8'));
const saida = lock.name === 'controle' ? ${JSON.stringify(controle)} : ${JSON.stringify(projeto)};
const json = { results: saida.pacotes ? [{ source: { path: alvo }, packages: saida.pacotes }] : [] };
process.stdout.write(saida.texto ?? JSON.stringify(json));
process.stderr.write(saida.stderr ?? '');
process.exit(saida.codigo);
`,
  );
  chmodSync(caminho, 0o755);
  return caminho;
}

// Uma cópia do script com outro osv-scanner.toml ao lado, porque ele lê o da raiz.
function scriptCom(toml: string): string {
  const raiz = pasta();
  mkdirSync(join(raiz, 'scripts'));
  for (const nome of [
    'vulnerabilidades.mjs',
    'apoio.mjs',
    'gitleaks-fixado.mjs',
    'osv-scanner-fixado.mjs',
  ])
    cpSync(resolve('scripts', nome), join(raiz, 'scripts', nome));
  writeFileSync(join(raiz, 'osv-scanner.toml'), toml);
  return join(raiz, 'scripts', 'vulnerabilidades.mjs');
}

function conferir(
  projeto: Saida,
  {
    noLock = projeto.pacotes ?? [],
    controle = CONTROLE_ACHADO,
    env = {},
    script = SCRIPT,
  }: { noLock?: Pacote[]; controle?: Saida; env?: Record<string, string>; script?: string } = {},
): { codigo: number | null; saida: string } {
  const alvo = pasta();
  const packages = Object.fromEntries(
    noLock.map((p) => [`node_modules/${p.package.name}`, { version: p.package.version }]),
  );
  writeFileSync(
    join(alvo, 'package-lock.json'),
    JSON.stringify({ name: 'projeto', lockfileVersion: 3, packages: { '': {}, ...packages } }),
  );
  const r = spawnSync(
    process.execPath,
    [script, '--alvo', alvo, '--binario', osvFalso(projeto, controle)],
    { encoding: 'utf8', env: { ...process.env, OSV_ACEITAR_BINARIO_DE_TESTE: '1', ...env } },
  );
  return { codigo: r.status, saida: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const raiz of pastas.splice(0)) rmSync(raiz, { recursive: true, force: true });
});

describe('vulnerabilidades: o que barra', () => {
  it('uma vulnerabilidade com CVSS 7 exato', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('a', '7.0')] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a@1.0.0: GHSA-a, CVSS 7.0');
  });

  it('uma vulnerabilidade numa dependência de desenvolvimento', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('a', '9.8', 'dev')] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a@1.0.0: GHSA-a, CVSS 9.8');
  });

  it('uma vulnerabilidade sem nota, que conta como alta', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('a', '')] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a@1.0.0: GHSA-a, sem nota');
  });

  it('uma vulnerabilidade com uma nota que não é número', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('a', 'LOW')] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a@1.0.0: GHSA-a, sem nota');
  });

  it('uma vulnerabilidade que nenhum grupo traz', () => {
    const solta = { ...limpo('a'), vulnerabilities: [{ id: 'MAL-2026-1' }] };
    const r = conferir({ codigo: 1, pacotes: [solta] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('a@1.0.0: MAL-2026-1, sem nota');
  });

  it('só a alta, quando há uma alta e uma média', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('alta', '8.1'), comNota('media', '6.9')] });
    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('GHSA-alta');
    expect(r.saida).toContain('1 achado(s)');
  });
});

describe('vulnerabilidades: o que passa', () => {
  it('nenhuma vulnerabilidade', () => {
    const r = conferir({ codigo: 0, pacotes: [limpo('a'), limpo('b')] });
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('2 pacote(s)');
  });

  it('uma vulnerabilidade com CVSS 6.9, e a saída diz quantas ficaram abaixo', () => {
    const r = conferir({ codigo: 1, pacotes: [comNota('a', '6.9')] });
    expect(r.codigo, r.saida).toBe(0);
    expect(r.saida).toContain('1 abaixo de CVSS 7');
  });
});

describe('vulnerabilidades: erros que falham', () => {
  it('o osv-scanner sem rede (código 127)', () => {
    const r = conferir({ codigo: 127, pacotes: [limpo('a')], stderr: 'request failed' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o osv-scanner falhou (código 127): request failed');
  });

  it('um erro escrito com código 0', () => {
    const r = conferir({ codigo: 0, pacotes: [limpo('a')], stderr: 'could not extract' });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o osv-scanner escreveu erros: could not extract');
  });

  it('um relatório que não é JSON', () => {
    const r = conferir({ codigo: 0, texto: 'ok' }, { noLock: [limpo('a')] });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não é JSON válido');
  });

  it('um relatório sem a lista de resultados', () => {
    const r = conferir({ codigo: 0, texto: '{}' }, { noLock: [limpo('a')] });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('sem a lista de resultados');
  });

  it('o código que diz que achou, com o relatório sem vulnerabilidade', () => {
    const r = conferir({ codigo: 1, pacotes: [limpo('a')] });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 1, mas o relatório');
  });

  it('o código 0, com vulnerabilidade no relatório', () => {
    const r = conferir({ codigo: 0, pacotes: [comNota('a', '9.8')] });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('saiu com 0, mas o relatório');
  });

  it('um pacote do package-lock.json que o osv-scanner não leu', () => {
    const r = conferir(
      { codigo: 0, pacotes: [limpo('a')] },
      { noLock: [limpo('a'), limpo('esquecido')] },
    );
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('não leu 1 pacote(s) do package-lock.json: esquecido@1.0.0');
  });

  it('um package-lock.json sem pacotes', () => {
    const r = conferir({ codigo: 0, pacotes: [] });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('nenhum pacote');
  });

  it('o controle positivo sem a vulnerabilidade conhecida', () => {
    const r = conferir(
      { codigo: 0, pacotes: [limpo('a')] },
      {
        controle: {
          codigo: 0,
          pacotes: [{ package: { name: 'minimist', version: '1.2.5' } }],
        },
      },
    );
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('controle');
  });

  it.each([
    ['com outro identificador', 'GHSA-outro-0000-0000', '9.8'],
    ['sem nota', 'GHSA-xvch-5gv4-984h', ''],
  ])('o controle positivo acusado %s', (_caso, id, nota) => {
    const r = conferir(
      { codigo: 0, pacotes: [limpo('a')] },
      {
        controle: {
          codigo: 1,
          pacotes: [
            {
              package: { name: 'minimist', version: '1.2.5' },
              groups: [{ ids: [id], max_severity: nota }],
              vulnerabilities: [{ id }],
            },
          ],
        },
      },
    );
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('o controle falhou');
  });

  it.each([
    ['uma vulnerabilidade ignorada', '[[IgnoredVulns]]\nid = "GHSA-a"\nreason = "x"\n'],
    ['um pacote ignorado', '[[PackageOverrides]]\nname = "a"\nignore = true\n'],
    ['qualquer outra entrada', '# comentário\nGoVersionOverride = "1.22"\n'],
  ])('um osv-scanner.toml com %s, mesmo sem nada a achar', (_caso, toml) => {
    const r = conferir({ codigo: 0, pacotes: [limpo('a')] }, { script: scriptCom(toml) });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('osv-scanner.toml');
  });

  it('o osv-scanner.toml só com comentários passa', () => {
    const r = conferir(
      { codigo: 0, pacotes: [limpo('a')] },
      { script: scriptCom('# só comentário\n\n  # recuado\n') },
    );
    expect(r.codigo, r.saida).toBe(0);
  });

  it('um binário com a soma SHA-256 diferente da fixada', () => {
    const r = conferir(
      { codigo: 0, pacotes: [limpo('a')] },
      { env: { OSV_ACEITAR_BINARIO_DE_TESTE: '' } },
    );
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });

  it('um binário de teste fora do Vitest', () => {
    const r = conferir({ codigo: 0, pacotes: [limpo('a')] }, { env: { VITEST: '' } });
    expect(r.codigo, r.saida).toBe(2);
    expect(r.saida).toContain('SHA-256');
  });
});

it('o osv-scanner.toml não ignora nenhuma vulnerabilidade', () => {
  const entradas = readFileSync('osv-scanner.toml', 'utf8')
    .split('\n')
    .filter((linha) => linha.trim() && !linha.startsWith('#'));
  expect(entradas).toEqual([]);
});
