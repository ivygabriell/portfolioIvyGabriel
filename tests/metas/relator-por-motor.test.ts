// Prova de que o relator da tela, num job do CI que roda um motor só (TELA_MOTOR, issue #141),
// exige todos os projetos desse motor, com os arquivos obrigatórios, e recusa um projeto de
// outro motor e um motor que a configuração não tem. Sem TELA_MOTOR, e fora do GitHub Actions
// mesmo com ela, como no check:tela local, exige os nove projetos.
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
async function rodar(projetos: string[]) {
  const relator = new RelatorDaTela();
  relator.onBegin(CONFIG);
  for (const projeto of projetos)
    for (const arquivo of OBRIGATORIOS) {
      const [caso, resultado] = teste(projeto, arquivo);
      relator.onTestBegin(caso);
      relator.onTestEnd(caso, resultado);
    }
  const erros: string[] = [];
  vi.spyOn(console, 'error').mockImplementation((texto: string) => erros.push(texto));
  const fim = await relator.onEnd(PASSOU);
  return { status: fim?.status ?? 'passed', erros: erros.join('\n') };
}

const DO_FIREFOX = ['firefox-celular', 'firefox-tablet', 'firefox-desktop'];
const TODOS = PROJETOS.map(({ name }) => name);

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('relator da tela: sem TELA_MOTOR, os nove projetos', () => {
  it('passa com os nove', async () => {
    vi.stubEnv('TELA_MOTOR', '');
    expect(await rodar(TODOS)).toEqual({ status: 'passed', erros: '' });
  });

  it('falha com os três de um motor só', async () => {
    vi.stubEnv('TELA_MOTOR', '');
    const r = await rodar(DO_FIREFOX);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: chromium-celular');
  });
});

describe('relator da tela: TELA_MOTOR fora do GitHub Actions', () => {
  it('não vale: exige os nove, e falha com os três de um motor', async () => {
    vi.stubEnv('GITHUB_ACTIONS', '');
    vi.stubEnv('TELA_MOTOR', 'firefox');
    const r = await rodar(DO_FIREFOX);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: chromium-celular');
  });
});

describe('relator da tela: com TELA_MOTOR no CI, os projetos desse motor', () => {
  beforeEach(() => vi.stubEnv('GITHUB_ACTIONS', 'true'));

  it('passa com os três projetos do motor', async () => {
    vi.stubEnv('TELA_MOTOR', 'firefox');
    expect(await rodar(DO_FIREFOX)).toEqual({ status: 'passed', erros: '' });
  });

  it('falha com um projeto do motor a menos', async () => {
    vi.stubEnv('TELA_MOTOR', 'firefox');
    const r = await rodar(['firefox-celular', 'firefox-tablet']);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto sem nenhum teste rodado: firefox-desktop');
  });

  it('falha com um projeto de outro motor', async () => {
    vi.stubEnv('TELA_MOTOR', 'firefox');
    const r = await rodar([...DO_FIREFOX, 'webkit-celular']);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('projeto fora deste job (TELA_MOTOR=firefox): webkit-celular');
  });

  it('falha com só o começo do nome de um motor', async () => {
    vi.stubEnv('TELA_MOTOR', 'firefo');
    const r = await rodar(DO_FIREFOX);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('TELA_MOTOR=firefo não é um motor da configuração');
  });

  it('falha com um motor que a configuração não tem, mesmo sem nenhum teste', async () => {
    vi.stubEnv('TELA_MOTOR', 'opera');
    const r = await rodar([]);
    expect(r.status).toBe('failed');
    expect(r.erros).toContain('TELA_MOTOR=opera não é um motor da configuração');
  });
});
