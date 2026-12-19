// Preparação global do Playwright: gera os dois builds dos testes de tela (CONSTRAINTS.md,
// "Builds que o CI gera") em cópias do projeto e serve cada um com o wrangler dev, pelo
// mesmo tests/apoio/hospedagem.ts dos testes do Vitest. Os endereços vão aos testes pelas
// variáveis de ambiente, como manda a documentação:
// https://playwright.dev/docs/test-global-setup-teardown#option-2-configure-globalsetup-and-globalteardown
import { servir, type Hospedagem } from './hospedagem';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from './projeto';

export const BUILDS = { previa: PREVIA, producao: PRODUCAO };
export type Build = keyof typeof BUILDS;

export function variavelDoEndereco(build: Build): string {
  return `TELA_ENDERECO_${build.toUpperCase()}`;
}

/** O endereço do servidor de um build, que a preparação global abriu. */
export function enderecoDe(build: Build): string {
  const endereco = process.env[variavelDoEndereco(build)];
  if (!endereco)
    throw new Error(`sem o servidor do build "${build}": rode pelo playwright.config.ts.`);
  return endereco;
}

export default async function prepararServidores(): Promise<() => Promise<void>> {
  const abertos: Array<{ projeto: Projeto; hospedagem?: Hospedagem }> = [];
  const fechar = async () => {
    for (const { projeto, hospedagem } of abertos.splice(0).reverse()) {
      await hospedagem?.fechar();
      projeto.remover();
    }
  };
  try {
    for (const [build, variaveis] of Object.entries(BUILDS) as Array<[Build, typeof PREVIA]>) {
      const aberto: { projeto: Projeto; hospedagem?: Hospedagem } = { projeto: copiarProjeto() };
      abertos.push(aberto);
      const resultado = aberto.projeto.npmRun('build', variaveis);
      if (resultado.codigo !== 0) throw new Error(`build "${build}" falhou:\n${resultado.saida}`);
      aberto.hospedagem = await servir(aberto.projeto.raiz);
      process.env[variavelDoEndereco(build)] = aberto.hospedagem.endereco;
    }
  } catch (erro) {
    await fechar();
    throw erro;
  }
  return fechar;
}
