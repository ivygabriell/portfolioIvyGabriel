// O consumir dos controles positivos da guarda da tela: retira da guarda um aviso que o teste
// provocou de propósito. Só tests/tela/guarda.spec.ts importa este módulo, e o ESLint recusa
// o import nos outros arquivos (eslint.config.mjs). A guarda não tem um método consumir: as
// listas dela se ligam a este módulo por um WeakMap, que um teste sem este import não alcança.
import { expect } from '@playwright/test';
import type { ErroNoConsole, Guarda } from './tela';

export interface Avisos {
  violacoes: string[];
  console: ErroNoConsole[];
  errosDaPagina: string[];
}

// O arquivo dos controles positivos, relativo à pasta dos testes.
const CONTROLES = 'tela/guarda.spec.ts';

const avisosDa = new WeakMap<Guarda, { avisos: Avisos; arquivo: string }>();

/**
 * Só tests/apoio/tela.ts chama, uma vez, ao criar a guarda de um teste, com o arquivo do
 * teste relativo à pasta dos testes.
 */
export function ligarAvisos(guarda: Guarda, avisos: Avisos, arquivo: string): void {
  if (avisosDa.has(guarda)) throw new Error('as listas desta guarda já estão ligadas');
  avisosDa.set(guarda, { avisos, arquivo });
}

/**
 * Afirma que há pelo menos um aviso do tipo que casa com o padrão e retira só esses. O resto
 * continua na guarda e faz o teste falhar.
 */
export function consumir(
  guarda: Guarda,
  tipo: 'violacoes' | 'console' | 'errosDaPagina',
  padrao: RegExp,
): void {
  const ligacao = avisosDa.get(guarda);
  if (!ligacao) throw new Error('esta guarda não veio do fixture da tela');
  // Um import que escape do ESLint (outro caminho, outra extensão) ainda para aqui.
  if (ligacao.arquivo !== CONTROLES) throw new Error('o consumir é só dos controles da guarda');
  const { avisos } = ligacao;
  const lista: Array<string | ErroNoConsole> = avisos[tipo];
  // Um erro do console casa pelo texto seguido do endereço, como em errosNoConsole().
  const texto = (item: string | ErroNoConsole) =>
    typeof item === 'string' ? item : `${item.texto} (${item.endereco})`;
  const restantes = lista.filter((item) => !padrao.test(texto(item)));
  expect(
    lista.length - restantes.length,
    `avisos em ${tipo} que casam com ${padrao}`,
  ).toBeGreaterThan(0);
  lista.splice(0, lista.length, ...restantes);
}
