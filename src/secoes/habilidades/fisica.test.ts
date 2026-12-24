// A queda das peças (R-11), sem navegador: a conta é a mesma, e o resultado também.
import { describe, expect, it } from 'vitest';
import { avancar, criarPeca, ondeEsta, PASSOS_POR_SEGUNDO, type Peca } from './fisica';

const CAIXA = { largura: 360, altura: 600 };

function passar(segundos: number, pecas: Peca[], caixa = CAIXA): number {
  let velocidade = 0;
  for (let i = 0; i < segundos * PASSOS_POR_SEGUNDO; i++) velocidade = avancar(pecas, caixa);
  return velocidade;
}

/** 27 peças do tamanho das do celular, nas linhas da caixa montada. */
function umaCaixaCheia(): Peca[] {
  return Array.from({ length: 27 }, (_, i) =>
    criarPeca({
      x: 60 + (i % 3) * 115,
      y: 40 + Math.floor(i / 3) * 40,
      angulo: 0,
      largura: 40 + ((i * 37) % 110),
      altura: 30,
    }),
  );
}

/** Quanto as duas peças entram uma na outra, em px, olhando pontos ao longo das duas. */
function invasao(p: Peca, q: Peca): number {
  const pontos = ({ a, b }: Peca) =>
    Array.from({ length: 21 }, (_, i) => ({
      x: a.x + ((b.x - a.x) * i) / 20,
      y: a.y + ((b.y - a.y) * i) / 20,
    }));
  const distancias = pontos(p).flatMap((m) =>
    pontos(q).map((n) => Math.hypot(m.x - n.x, m.y - n.y)),
  );
  return p.raio + q.raio - Math.min(...distancias);
}

describe('uma peça', () => {
  it('nasce onde está no desenho, e fica do mesmo tamanho', () => {
    const peca = criarPeca({ x: 100, y: 50, angulo: 0.3, largura: 90, altura: 30 });

    const { x, y, angulo } = ondeEsta(peca);

    expect(x).toBeCloseTo(100);
    expect(y).toBeCloseTo(50);
    expect(angulo).toBeCloseTo(0.3);
  });

  it('solta, cai até o chão e para ali', () => {
    const peca = criarPeca({ x: 180, y: 50, angulo: 0, largura: 90, altura: 30 });

    const velocidade = passar(3, [peca]);

    expect(ondeEsta(peca).y).toBeCloseTo(CAIXA.altura - 15, 0);
    expect(velocidade).toBeLessThan(0.05);
  });

  it('inclinada, deita quando chega ao chão, sem virar o texto de cabeça para baixo', () => {
    const peca = criarPeca({ x: 180, y: 300, angulo: 0.8, largura: 90, altura: 30 });

    passar(3, [peca]);

    expect(ondeEsta(peca).angulo).toBeCloseTo(0, 1);
  });

  it('inclinada além de 90 graus, a peça se lê do outro lado', () => {
    const peca = criarPeca({ x: 0, y: 0, angulo: 2.5, largura: 90, altura: 30 });

    expect(ondeEsta(peca).angulo).toBeCloseTo(2.5 - Math.PI);
  });

  it('com a parede no caminho, não sai da caixa', () => {
    const peca = criarPeca({ x: 5, y: 50, angulo: 0, largura: 90, altura: 30 });

    passar(1, [peca]);

    expect(Math.min(peca.a.x, peca.b.x)).toBeGreaterThanOrEqual(15);
  });

  it('puxada, vai até quem a puxa, também contra a queda', () => {
    const peca = criarPeca({ x: 180, y: 585, angulo: 0, largura: 90, altura: 30 });

    for (let i = 0; i < PASSOS_POR_SEGUNDO; i++) avancar([peca], CAIXA, { peca, x: 100, y: 200 });

    expect(ondeEsta(peca).x).toBeCloseTo(100, -1);
    expect(ondeEsta(peca).y).toBeCloseTo(200, -1);
  });

  it('puxada depressa para fora da caixa, para na parede e continua do mesmo tamanho', () => {
    const peca = criarPeca({ x: 180, y: 300, angulo: 0, largura: 90, altura: 30 });

    for (let i = 0; i < 60; i++) avancar([peca], CAIXA, { peca, x: 900, y: 300 });
    passar(1, [peca]);

    expect(Math.hypot(peca.b.x - peca.a.x, peca.b.y - peca.a.y)).toBeCloseTo(60, 0);
  });
});

describe('a caixa cheia', () => {
  it('as peças se empilham sem sair da caixa e sem entrar uma na outra', () => {
    const pecas = umaCaixaCheia();

    passar(6, pecas);

    const pontas = pecas.flatMap(({ a, b }) => [a, b]);
    expect(Math.min(...pontas.map(({ x }) => x))).toBeGreaterThanOrEqual(14.9);
    expect(Math.max(...pontas.map(({ x }) => x))).toBeLessThanOrEqual(CAIXA.largura - 14.9);
    expect(Math.max(...pontas.map(({ y }) => y))).toBeLessThanOrEqual(CAIXA.altura - 14.9);
    const invasoes = pecas.flatMap((p, i) => pecas.slice(i + 1).map((q) => invasao(p, q)));
    expect(Math.max(...invasoes)).toBeLessThan(3);
  });

  it('em cinco segundos a pilha assenta: no seguinte, ninguém anda nem 1 px', () => {
    const pecas = umaCaixaCheia();
    passar(5, pecas);
    const antes = pecas.map(ondeEsta);

    passar(1, pecas);

    const andou = pecas.map(ondeEsta).map(({ x, y }, i) => {
      const { x: xAntes = 0, y: yAntes = 0 } = antes[i] ?? {};
      return Math.hypot(x - xAntes, y - yAntes);
    });
    expect(Math.max(...andou)).toBeLessThan(1);
  });

  it('a mesma caixa cai sempre do mesmo jeito', () => {
    const [uma, outra] = [umaCaixaCheia(), umaCaixaCheia()];

    passar(2, uma);
    passar(2, outra);

    expect(uma.map(ondeEsta)).toEqual(outra.map(ondeEsta));
  });
});
