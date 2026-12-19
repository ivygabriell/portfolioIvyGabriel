// Preparação global do Playwright: serve os dois builds dos testes de tela (CONSTRAINTS.md,
// "Builds que o CI gera", prévia e produção com as fixtures) com o wrangler dev, pelo mesmo
// tests/apoio/hospedagem.ts dos testes do Vitest, cada um numa cópia do projeto.
// - No CI, o build vem pronto: TELA_DIST_PREVIA e TELA_DIST_PRODUCAO apontam para cópias
//   do dist/ que o conferir-build aprovou, e a preparação recusa refazer o build.
// - Fora do CI, sem essas variáveis, a preparação gera cada build na cópia, com as mesmas
//   variáveis do CI.
// Os endereços vão aos testes pelas variáveis de ambiente, como manda a documentação:
// https://playwright.dev/docs/test-global-setup-teardown#option-2-configure-globalsetup-and-globalteardown
import { cpSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { servir, type Hospedagem } from './hospedagem';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from './projeto';

const BUILDS = { previa: PREVIA, producao: PRODUCAO };
export type Build = keyof typeof BUILDS;

export function variavelDoEndereco(build: Build): string {
  return `TELA_ENDERECO_${build.toUpperCase()}`;
}

export function variavelDoDist(build: Build): string {
  return `TELA_DIST_${build.toUpperCase()}`;
}

/** O endereço do servidor de um build, que a preparação global abriu. */
export function enderecoDe(build: Build): string {
  const endereco = process.env[variavelDoEndereco(build)];
  if (!endereco)
    throw new Error(`sem o servidor do build "${build}": rode pelo playwright.config.ts.`);
  return endereco;
}

// Põe o dist/ do build na cópia do projeto: o pronto, se houver, ou um build novo.
function prepararDist(projeto: Projeto, build: Build): void {
  const pronto = process.env[variavelDoDist(build)];
  if (pronto) {
    if (!existsSync(join(pronto, 'index.html')))
      throw new Error(`${variavelDoDist(build)} não aponta para um build: ${pronto}`);
    cpSync(pronto, join(projeto.raiz, 'dist'), { recursive: true });
    return;
  }
  if (process.env.GITHUB_ACTIONS === 'true')
    throw new Error(
      `no CI, os testes de tela servem o dist/ que o conferir-build aprovou: falta ${variavelDoDist(build)}.`,
    );
  const resultado = projeto.npmRun('build', BUILDS[build]);
  if (resultado.codigo !== 0) throw new Error(`build "${build}" falhou:\n${resultado.saida}`);
}

export function criarPreparacao({ servir: servirBuild = servir } = {}) {
  return async function prepararServidores(): Promise<() => Promise<void>> {
    const abertos: Array<{ projeto: Projeto; hospedagem?: Hospedagem }> = [];
    const fechar = async () => {
      for (const { projeto, hospedagem } of abertos.splice(0).reverse()) {
        await hospedagem?.fechar();
        projeto.remover();
      }
    };
    try {
      for (const build of Object.keys(BUILDS) as Build[]) {
        const aberto: { projeto: Projeto; hospedagem?: Hospedagem } = { projeto: copiarProjeto() };
        abertos.push(aberto);
        prepararDist(aberto.projeto, build);
        aberto.hospedagem = await servirBuild(aberto.projeto.raiz);
        process.env[variavelDoEndereco(build)] = aberto.hospedagem.endereco;
      }
    } catch (erro) {
      // Nenhum endereço fica apontando para um servidor fechado.
      for (const build of Object.keys(BUILDS) as Build[])
        Reflect.deleteProperty(process.env, variavelDoEndereco(build));
      await fechar();
      throw erro;
    }
    return fechar;
  };
}

export default criarPreparacao();
