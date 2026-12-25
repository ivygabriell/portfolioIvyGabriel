// A conta do balanço do crachá (R-19), sem navegador: quadro a quadro, a 60 por segundo.
import { describe, expect, it } from 'vitest';
import { balancar, EMPURRAO, PARADO, type Balanco } from './pendulo';

const QUADRO = 1 / 60;

/** Todos os quadros destes segundos, com a mão no mesmo ângulo ou sem ela. */
function passar(segundos: number, inicio: Balanco, mao?: number): Balanco[] {
  const quadros = [inicio];
  for (let i = 0; i < segundos * 60; i += 1)
    quadros.push(balancar(quadros.at(-1) ?? inicio, QUADRO, mao));
  return quadros.slice(1);
}
const angulos = (quadros: Balanco[]) => quadros.map(({ inclinacao }) => inclinacao.valor);
const empurrado: Balanco = { ...PARADO, inclinacao: { valor: 0, velocidade: EMPURRAO } };

describe('sem a mão', () => {
  it('parado, continua reto', () => {
    expect(passar(1, PARADO).at(-1)).toEqual(PARADO);
  });

  it('com um empurrão, vai para um lado e depois para o outro, até uns 15 graus', () => {
    const caminho = angulos(passar(2, empurrado));

    expect(Math.max(...caminho)).toBeGreaterThan(10);
    expect(Math.max(...caminho)).toBeLessThan(16);
    expect(Math.min(...caminho)).toBeLessThan(-5);
  });

  it('balança cada vez menos, e em 15 segundos está quase reto', () => {
    const caminho = angulos(passar(16, empurrado));

    expect(Math.max(...caminho.slice(15 * 60).map(Math.abs))).toBeLessThan(0.1);
  });

  it('enquanto balança, vira um pouco de lado; no fim, fica de frente', () => {
    const giros = passar(16, empurrado).map(({ giro }) => Math.abs(giro.valor));

    expect(Math.max(...giros)).toBeGreaterThan(5);
    expect(Math.max(...giros)).toBeLessThan(40);
    expect(giros.at(-1)).toBeLessThan(0.1);
  });
});

describe('na mão', () => {
  it('chega aonde a mão está', () => {
    expect(angulos(passar(1, PARADO, 12)).at(-1)).toBeCloseTo(12, 1);
  });

  it('solto no caminho, continua para onde ia', () => {
    const levado = passar(0.05, PARADO, 12).at(-1) ?? PARADO;
    const [solto] = passar(QUADRO, levado);

    expect(solto?.inclinacao.valor).toBeGreaterThan(levado.inclinacao.valor);
  });

  it('segurado parado e depois solto, volta para baixo', () => {
    const segurado = passar(2, PARADO, 12).at(-1) ?? PARADO;

    expect(angulos(passar(1, segurado)).some((angulo) => angulo < 0)).toBe(true);
  });
});
