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

const avisosDa = new WeakMap<Guarda, Avisos>();

/** Só tests/apoio/tela.ts chama, uma vez, ao criar a guarda de um teste. */
export function ligarAvisos(guarda: Guarda, avisos: Avisos): void {
  if (avisosDa.has(guarda)) throw new Error('as listas desta guarda já estão ligadas');
  avisosDa.set(guarda, avisos);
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
  const avisos = avisosDa.get(guarda);
  if (!avisos) throw new Error('esta guarda não veio do fixture da tela');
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
