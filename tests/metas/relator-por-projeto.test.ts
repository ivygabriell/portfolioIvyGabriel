// Prova de que o relator da tela, num job do CI que roda um projeto só (TELA_PROJETO, issue #226),
// exige exatamente esse projeto, com os arquivos obrigatórios, e recusa outro projeto e um valor
// que não é o nome inteiro de um projeto da configuração, o vazio incluído. Sem TELA_PROJETO, e
// fora do GitHub Actions mesmo com ela, como no check:tela local, exige os nove projetos.
import type { FullConfig, FullResult, TestCase, TestResult } from '@playwright/test/reporter';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RelatorDaTela, { MARCA_DA_GUARDA, OBRIGATORIOS } from '../apoio/relator-da-tela';

const PASTA = '/projeto/tests';
const MOTORES = ['chromium', 'firefox', 'webkit'];
const TAMANHOS = ['celular', 'tablet', 'desktop'];
const PROJETOS = MOTORES.flatMap((motor) =>
  TAMANHOS.map((tamanho) => ({
    name: `${motor}-${tamanho}`,
    testDir: PASTA,
    use: { browserName: motor },
  })),
);
const CONFIG = { projects: PROJETOS } as unknown as FullConfig;
const PASSOU = { status: 'passed' } as FullResult;

// Um teste que passou, de um arquivo obrigatório, com a marca da guarda.
function teste(projeto: string, arquivo: string): [TestCase, TestResult] {
  const dadosDoProjeto = PROJETOS.find(({ name }) => name === projeto);
  const caso = {
    parent: {
      type: 'file',
      location: { file: `${PASTA}/${arquivo}` },
      project: () => dadosDoProjeto,
    },
    location: { file: `${PASTA}/${arquivo}` },
    titlePath: () => ['', projeto, arquivo, 'caso'],
    expectedStatus: 'passed',
    outcome: () => 'expected',
    annotations: [],
  } as unknown as TestCase;
  const resultado = {
    status: 'passed',
    retry: 0,
    annotations: [{ ...MARCA_DA_GUARDA }],
  } as unknown as TestResult;
  return [caso, resultado];
}

// Roda o relator com os projetos dados, cada um com os três arquivos obrigatórios.
async function rodar(projetos: string[], arquivos = OBRIGATORIOS) {
  const relator = new RelatorDaTela();
  relator.onBegin(CONFIG);
  for (const projeto of projetos)
    for (const arquivo of arquivos) {
      const [caso, resultado] = teste(projeto, arquivo);
      relator.onTestBegin(caso);
      relator.onTestEnd(caso, resultado);
    }
  const erros: string[] = [];
  vi.spyOn(console, 'error').mockImplementation((texto: string) => erros.push(texto));
  const fim = await relator.onEnd(PASSOU);
  return { status: fim?.status ?? 'passed', erros: erros.join('\n') };
}

const TODOS = PROJETOS.map(({ name }) => name);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

// O job das verificações roda o Playwright nas provas das metas, no GitHub Actions e sem a
// TELA_PROJETO.
describe.each(['', 'true'])('relator da tela: sem TELA_PROJETO (GITHUB_ACTIONS="%s")', (ci) => {
  beforeEach(() => {
    vi.stubEnv('GITHUB_ACTIONS', ci);
    vi.stubEnv('TELA_PROJETO', undefined);
  });

  it('passa com os nove', async () => {
    expect(await rodar(TODOS)).toEqual({ status: 'passed', erros: '' });
  });

  it('falha com um projeto só', async () => {
    const r = await rodar(['firefox-celular']);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: chromium-celular');
  });
});

describe('relator da tela: TELA_PROJETO fora do GitHub Actions', () => {
  it('não vale: exige os nove, e falha com o projeto dela', async () => {
    vi.stubEnv('GITHUB_ACTIONS', '');
    vi.stubEnv('TELA_PROJETO', 'firefox-celular');
    const r = await rodar(['firefox-celular']);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: chromium-celular');
  });
});

describe('relator da tela: com TELA_PROJETO no CI, exatamente esse projeto', () => {
  beforeEach(() => vi.stubEnv('GITHUB_ACTIONS', 'true'));

  it.each(TODOS)('passa com %s, que rodou os arquivos obrigatórios', async (projeto) => {
    vi.stubEnv('TELA_PROJETO', projeto);
    expect(await rodar([projeto])).toEqual({ status: 'passed', erros: '' });
  });

  it('falha quando o projeto não roda nenhum teste', async () => {
    vi.stubEnv('TELA_PROJETO', 'firefox-celular');
    const r = await rodar([]);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: firefox-celular');
  });

  it.each(OBRIGATORIOS)('falha quando o projeto não roda %s', async (falta) => {
    vi.stubEnv('TELA_PROJETO', 'firefox-celular');
    const r = await rodar(
      ['firefox-celular'],
      OBRIGATORIOS.filter((arquivo) => arquivo !== falta),
    );
    expect(r.status).toBe('failed');
    expect(r.erros).toContain(`projeto que não rodou ${falta}: firefox-celular`);
  });

  it('falha quando roda outro projeto no lugar, do mesmo motor', async () => {
    vi.stubEnv('TELA_PROJETO', 'firefox-celular');
    const r = await rodar(['firefox-tablet']);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: firefox-celular');
  });

  it.each([
    ['do mesmo motor', 'firefox-tablet'],
    ['do mesmo tamanho, em outro motor', 'webkit-celular'],
  ])('falha quando roda um projeto a mais, %s', async (_caso, outro) => {
    vi.stubEnv('TELA_PROJETO', 'firefox-celular');
    const r = await rodar(['firefox-celular', outro]);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain(`projeto fora deste job (TELA_PROJETO=firefox-celular): ${outro}`);
  });

  // Com os nove rodados, a única falha possível é a do valor.
  it.each([
    ['vazio', ''],
    ['só o motor', 'firefox'],
    ['o começo do nome', 'firefox-cel'],
    ['o curinga do --project', 'firefox-*'],
    ['outra caixa', 'Firefox-Celular'],
    ['um espaço a mais', 'firefox-celular '],
    ['um motor que não existe', 'opera-celular'],
  ])('falha com um valor que não é um projeto: %s', async (_caso, valor) => {
    vi.stubEnv('TELA_PROJETO', valor);
    const r = await rodar(TODOS);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain(`TELA_PROJETO="${valor}" não é um projeto da configuração`);
  });

  it('falha com um valor desconhecido mesmo sem nenhum teste', async () => {
    vi.stubEnv('TELA_PROJETO', 'opera-celular');
    const r = await rodar([]);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('TELA_PROJETO="opera-celular" não é um projeto da configuração');
  });
});
