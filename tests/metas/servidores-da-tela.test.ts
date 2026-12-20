// Prova da preparação global dos testes de tela (tests/apoio/servidores-da-tela.ts): no CI,
// ela serve o dist/ que o conferir-build aprovou, nunca um build feito por fora; quando
// falha no meio, não deixa endereço nem servidor para trás.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { servir } from '../apoio/hospedagem';
import { criarPreparacao, variavelDoDist, variavelDoEndereco } from '../apoio/servidores-da-tela';

let pasta: string;

// Um dist/ pronto, com uma marca para o teste reconhecer o que foi servido.
function distPronto(marca: string): string {
  const dist = join(pasta, marca);
  mkdirSync(dist);
  writeFileSync(join(dist, 'index.html'), `<main>${marca}</main>`);
  return dist;
}

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), 'dist-da-tela-'));
  vi.stubEnv(variavelDoEndereco('previa'), undefined);
  vi.stubEnv(variavelDoEndereco('producao'), undefined);
});

afterEach(() => {
  vi.unstubAllEnvs();
  rmSync(pasta, { recursive: true, force: true });
});

it('controle: serve o dist/ indicado de cada build, sem refazer o build', async () => {
  vi.stubEnv(variavelDoDist('previa'), distPronto('marca-da-previa'));
  vi.stubEnv(variavelDoDist('producao'), distPronto('marca-da-producao'));
  // Sem o npm no PATH, um build feito por fora falharia.
  vi.stubEnv('PATH', '');

  const fechar = await criarPreparacao()();
  try {
    const previa = await fetch(process.env[variavelDoEndereco('previa')] ?? '');
    const producao = await fetch(process.env[variavelDoEndereco('producao')] ?? '');

    expect(await previa.text()).toContain('marca-da-previa');
    expect(await producao.text()).toContain('marca-da-producao');
  } finally {
    await fechar();
  }
});

it('no CI, recusa refazer o build quando falta o dist/ aprovado', async () => {
  vi.stubEnv('GITHUB_ACTIONS', 'true');
  vi.stubEnv(variavelDoDist('previa'), undefined);

  await expect(criarPreparacao()()).rejects.toThrow(
    `no CI, os testes de tela servem o dist/ que o conferir-build aprovou: falta ${variavelDoDist('previa')}`,
  );
  expect(process.env[variavelDoEndereco('previa')]).toBeUndefined();
});

it('falha quando o dist/ indicado não é um build', async () => {
  vi.stubEnv(variavelDoDist('previa'), join(pasta, 'nao-existe'));

  await expect(criarPreparacao()()).rejects.toThrow(
    `${variavelDoDist('previa')} não aponta para um build`,
  );
});

it('na falha do segundo wrangler, apaga o endereço do primeiro e fecha o servidor dele', async () => {
  vi.stubEnv(variavelDoDist('previa'), distPronto('marca-da-previa'));
  vi.stubEnv(variavelDoDist('producao'), distPronto('marca-da-producao'));
  const enderecos: string[] = [];
  let chamadas = 0;
  // O primeiro sobe; o segundo é um wrangler de verdade que não fica pronto a tempo.
  const servirComFalha = async (raiz: string) => {
    chamadas += 1;
    const hospedagem = await servir(raiz, { limiteMs: chamadas === 1 ? 30_000 : 1 });
    enderecos.push(hospedagem.endereco);
    return hospedagem;
  };

  await expect(criarPreparacao({ servir: servirComFalha })()).rejects.toThrow(
    'wrangler dev: não ficou pronto a tempo.',
  );

  expect(process.env[variavelDoEndereco('previa')]).toBeUndefined();
  expect(process.env[variavelDoEndereco('producao')]).toBeUndefined();
  expect(enderecos).toHaveLength(1);
  await expect(fetch(enderecos[0] ?? '')).rejects.toThrow('fetch failed');
});

it('a preparação global falha, sem deixar endereço, quando o build não roda', async () => {
  // Sem o npm no PATH, o build não roda, e o wrangler nem chega a abrir. Fora do CI e sem
  // um dist/ pronto, a preparação faz o build.
  vi.stubEnv('PATH', '');
  vi.stubEnv('GITHUB_ACTIONS', '');
  vi.stubEnv(variavelDoDist('previa'), undefined);
  vi.stubEnv(variavelDoEndereco('previa'), 'http://127.0.0.1:1');

  await expect(criarPreparacao()()).rejects.toThrow('build "previa" falhou');
  expect(process.env[variavelDoEndereco('previa')]).toBeUndefined();
});
