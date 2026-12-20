// Prova da preparação global dos testes de tela (tests/apoio/servidores-da-tela.ts): no CI,
// ela serve o dist/ que o conferir-build aprovou, nunca um build feito por fora; quando
// falha no meio, não deixa endereço nem servidor para trás.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, expect, it, onTestFinished, vi } from 'vitest';
import { servir, type Hospedagem } from '../apoio/hospedagem';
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

// Um wrangler falso, para o teste escolher qual fechar() falha. Guarda as cópias do projeto
// que recebeu e as que mandou fechar, e se cada cópia ainda existia quando o fechar() veio.
function servidoresFalsos(falhaAoFechar: (numero: number) => string | undefined) {
  const raizes: string[] = [];
  const fechados: string[] = [];
  const copiaExistiaAoFechar: boolean[] = [];
  // A cópia de um servidor que não fechou fica para trás; o teste a apaga no fim.
  onTestFinished(() => {
    for (const raiz of raizes) rmSync(raiz, { recursive: true, force: true });
  });
  const servirFalso = (raiz: string): Promise<Hospedagem> => {
    raizes.push(raiz);
    const numero = raizes.length;
    return Promise.resolve({
      endereco: `http://127.0.0.1:${String(numero)}`,
      pedir: () => Promise.reject(new Error('o teste não pede nada')),
      fechar: () => {
        fechados.push(raiz);
        copiaExistiaAoFechar.push(existsSync(raiz));
        const motivo = falhaAoFechar(numero);
        return motivo ? Promise.reject(new Error(motivo)) : Promise.resolve();
      },
    });
  };
  return { raizes, fechados, copiaExistiaAoFechar, servirFalso };
}

it('quando o primeiro fechar() falha, fecha os outros servidores e o erro leva o motivo', async () => {
  vi.stubEnv(variavelDoDist('previa'), distPronto('marca-da-previa'));
  vi.stubEnv(variavelDoDist('producao'), distPronto('marca-da-producao'));
  // O laço antigo fechava na ordem inversa: a falha da produção impedia o fechar() da prévia.
  const { raizes, fechados, copiaExistiaAoFechar, servirFalso } = servidoresFalsos((numero) =>
    numero === 2 ? 'o servidor da produção não fechou' : undefined,
  );
  const fechar = await criarPreparacao({ servir: servirFalso })();

  const erro: unknown = await fechar().then(
    () => undefined,
    (motivo: unknown) => motivo,
  );

  expect([...fechados].sort()).toEqual([...raizes].sort());
  // A cópia só sai depois de o servidor fechar, e a do que não fechou fica.
  expect(copiaExistiaAoFechar).toEqual([true, true]);
  expect(existsSync(raizes[0] ?? '')).toBe(false);
  expect(existsSync(raizes[1] ?? '')).toBe(true);
  expect(erro).toBeInstanceOf(AggregateError);
  expect((erro as AggregateError).errors).toEqual([new Error('o servidor da produção não fechou')]);
});

it('quando todos os fechar() falham, o erro junta os motivos de todos', async () => {
  vi.stubEnv(variavelDoDist('previa'), distPronto('marca-da-previa'));
  vi.stubEnv(variavelDoDist('producao'), distPronto('marca-da-producao'));
  const { raizes, fechados, servirFalso } = servidoresFalsos(
    (numero) => `o servidor ${String(numero)} não fechou`,
  );
  const fechar = await criarPreparacao({ servir: servirFalso })();

  const erro: unknown = await fechar().then(
    () => undefined,
    (motivo: unknown) => motivo,
  );

  expect([...fechados].sort()).toEqual([...raizes].sort());
  expect(erro).toBeInstanceOf(AggregateError);
  expect((erro as AggregateError).errors.map((motivo: Error) => motivo.message).sort()).toEqual([
    'o servidor 1 não fechou',
    'o servidor 2 não fechou',
  ]);
  expect((erro as AggregateError).message).toContain('o servidor 1 não fechou');
  expect((erro as AggregateError).message).toContain('o servidor 2 não fechou');
});

it('na falha ao abrir, o erro leva o motivo da abertura e o de cada fechar() que falhou', async () => {
  vi.stubEnv(variavelDoDist('previa'), distPronto('marca-da-previa'));
  vi.stubEnv(variavelDoDist('producao'), distPronto('marca-da-producao'));
  // O primeiro abre e não fecha; o segundo nem abre.
  const { raizes, fechados, servirFalso } = servidoresFalsos(() => 'a prévia não fechou');
  const servirComFalha = (raiz: string) =>
    raizes.length === 1 ? Promise.reject(new Error('a produção não abriu')) : servirFalso(raiz);

  const erro: unknown = await criarPreparacao({ servir: servirComFalha })().then(
    () => undefined,
    (motivo: unknown) => motivo,
  );

  expect(fechados).toEqual(raizes);
  expect(process.env[variavelDoEndereco('previa')]).toBeUndefined();
  expect(erro).toBeInstanceOf(AggregateError);
  expect((erro as AggregateError).errors).toEqual([
    new Error('a produção não abriu'),
    new Error('a prévia não fechou'),
  ]);
  expect((erro as AggregateError).message).toContain('a produção não abriu');
  expect((erro as AggregateError).message).toContain('a prévia não fechou');
});
