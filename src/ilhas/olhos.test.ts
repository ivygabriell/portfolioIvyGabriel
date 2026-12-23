import { describe, expect, it } from 'vitest';
import { ALCANCE, desvioDoOlhar } from './olhos';

describe('para onde o olho vai (R-38)', () => {
  const olho = { x: 100, y: 100 };

  it('sem ninguém para olhar, fica no centro', () => {
    expect(desvioDoOlhar(olho, undefined)).toEqual({ x: 0, y: 0 });
    expect(desvioDoOlhar(olho, olho)).toEqual({ x: 0, y: 0 });
  });

  it.each([
    ['direita', { x: 900, y: 100 }, { x: ALCANCE, y: 0 }],
    ['esquerda', { x: -900, y: 100 }, { x: -ALCANCE, y: 0 }],
    ['cima', { x: 100, y: -900 }, { x: 0, y: -ALCANCE }],
    ['baixo', { x: 100, y: 900 }, { x: 0, y: ALCANCE }],
  ])('de longe, vai até a borda, para a %s', (_lado, alvo, esperado) => {
    const { x, y } = desvioDoOlhar(olho, alvo);

    expect(x).toBeCloseTo(esperado.x);
    expect(y).toBeCloseTo(esperado.y);
  });

  it('na diagonal, a distância do centro continua dentro do alcance', () => {
    const { x, y } = desvioDoOlhar(olho, { x: 1000, y: 1000 });

    expect(Math.hypot(x, y)).toBeCloseTo(ALCANCE);
    expect(x).toBeCloseTo(y);
  });

  it('de perto, vai só um pouco', () => {
    const { x } = desvioDoOlhar(olho, { x: 120, y: 100 });

    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(ALCANCE);
  });
});
