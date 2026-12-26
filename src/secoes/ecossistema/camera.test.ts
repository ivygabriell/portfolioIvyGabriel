// A conta da viagem do Ecossistema (R-37), sem navegador: da rolagem à parada, e da parada ao lugar
// da câmera.
import { describe, expect, it } from 'vitest';
import {
  cabeNaTela,
  cameraEm,
  momentoDa,
  quadroDe,
  rondaDo,
  type Medidas,
  type Momento,
} from './camera';

// 1280 × 800 e 360 × 740, as telas das capturas, com as medidas do CSS.
const DESKTOP: Medidas = {
  desktop: true,
  largura: 1020,
  altura: 800,
  alturaDoMapa: 430,
  discos: [
    { x: 204, y: 236 },
    { x: 510, y: 116 },
    { x: 816, y: 236 },
  ],
  raio: 90,
  fimDoTitulo: 72,
  frase: 325,
  fraseDoMapa: 59,
  nomeDoMetodo: 71.5,
};
const CELULAR: Medidas = {
  desktop: false,
  largura: 320,
  altura: 740,
  alturaDoMapa: 496.8,
  discos: [
    { x: 80, y: 84.5 },
    { x: 236.8, y: 203.7 },
    { x: 86.4, y: 327.9 },
  ],
  raio: 52.2,
  fimDoTitulo: 125,
  frase: 230,
  fraseDoMapa: 212,
  nomeDoMetodo: 16,
};
const em = (de: number, andou = 0): Momento => ({ de, andou });
/** Onde um ponto do mapa aparece na tela. */
const naTela = (
  { x, y, escala }: ReturnType<typeof cameraEm>,
  ponto: { x: number; y: number },
) => ({
  x: x + ponto.x * escala,
  y: y + ponto.y * escala,
});
const disco = (medidas: Medidas, i: number) => medidas.discos[i] ?? { x: 0, y: 0 };

describe('da rolagem ao momento', () => {
  it('no começo está na primeira parada, e no fim, no mapa', () => {
    expect(momentoDa(0, 3)).toEqual(em(0, 0));
    expect(momentoDa(1, 3)).toEqual(em(2, 1));
  });

  it('antes do começo e depois do fim, fica na ponta', () => {
    expect(momentoDa(-0.5, 3)).toEqual(momentoDa(0, 3));
    expect(momentoDa(1.5, 3)).toEqual(momentoDa(1, 3));
  });

  it('rolar sempre avança: nenhum passo volta', () => {
    const posicoes = Array.from({ length: 101 }, (_, i) => {
      const { de, andou } = momentoDa(i / 100, 3);
      return de + andou;
    });

    expect(posicoes).toEqual(posicoes.toSorted((a, b) => a - b));
    expect(new Set(posicoes.map(Math.floor))).toEqual(new Set([0, 1, 2, 3]));
  });

  it('para um pouco em cada parada, para dar tempo de ler', () => {
    expect(momentoDa(1 / 3 + 0.05, 3)).toEqual(em(1, 0));
  });
});

describe('a câmera', () => {
  it('no desktop, põe o disco da parada grande, à direita e no meio da altura', () => {
    const camera = cameraEm(em(0), DESKTOP);

    expect(camera.escala).toBeCloseTo(2.35);
    expect(naTela(camera, disco(DESKTOP, 0))).toEqual({
      x: expect.closeTo(749.7),
      y: expect.closeTo(400),
    });
  });

  it('no celular, põe o disco no meio da largura, acima da frase', () => {
    const camera = cameraEm(em(1), CELULAR);

    expect(camera.escala).toBeCloseTo(2.1);
    expect(naTela(camera, disco(CELULAR, 1))).toEqual({
      x: expect.closeTo(160),
      y: expect.closeTo(273.8),
    });
  });

  it('entre duas paradas, vai de uma à outra e se afasta um pouco no caminho', () => {
    const meio = cameraEm(em(0, 0.5), DESKTOP);

    expect(meio.escala).toBeCloseTo(2.35 * 0.78);
    expect(cameraEm(em(0, 1), DESKTOP)).toEqual(cameraEm(em(1, 0), DESKTOP));
  });

  it('no fim, mostra o mapa inteiro, entre o título e a frase', () => {
    for (const medidas of [DESKTOP, CELULAR]) {
      const camera = cameraEm(em(2, 1), medidas);
      const canto = naTela(camera, { x: medidas.largura, y: medidas.alturaDoMapa });

      expect(camera.x).toBeGreaterThanOrEqual(0);
      expect(canto.x).toBeLessThanOrEqual(medidas.largura);
      expect(camera.y).toBeGreaterThan(medidas.fimDoTitulo);
      expect(canto.y).toBeLessThan(medidas.altura - medidas.fraseDoMapa);
    }
  });

  it('no fim, o nome do método fica acima da frase, também quando desce mais do que no desenho', () => {
    // 1280 × 800 com a letra em 32 px.
    const letraGrande = { ...DESKTOP, fimDoTitulo: 218, fraseDoMapa: 83, nomeDoMetodo: 87.5 };
    const camera = cameraEm(em(2, 1), letraGrande);
    const peDoNome = naTela(camera, {
      x: 0,
      y: letraGrande.alturaDoMapa + letraGrande.nomeDoMetodo,
    }).y;

    expect(peDoNome).toBeLessThan(letraGrande.altura - letraGrande.fraseDoMapa);
  });

  it('em janela baixa, o disco encolhe para não cobrir o título nem a frase', () => {
    const baixa = { ...CELULAR, altura: 500 };
    const camera = cameraEm(em(0), baixa);
    const { y } = naTela(camera, disco(baixa, 0));
    const raio = baixa.raio * camera.escala;

    expect(y - raio).toBeGreaterThanOrEqual(baixa.fimDoTitulo);
    expect(y + raio).toBeLessThanOrEqual(baixa.altura - baixa.frase);
  });

  it('em tela baixa, o mapa usa o espaço dos textos e não some', () => {
    const baixa = { ...CELULAR, altura: 600 };
    const camera = cameraEm(em(2, 1), baixa);
    const canto = naTela(camera, { x: baixa.largura, y: baixa.alturaDoMapa });

    expect(camera.escala).toBeGreaterThan(0.45);
    expect(camera.y).toBeGreaterThan(baixa.fimDoTitulo);
    expect(canto.y).toBeLessThan(baixa.altura - baixa.fraseDoMapa);
  });

  it('sem o método, o mapa ocupa também o lugar da frase dele', () => {
    const semMetodo = { ...CELULAR, fraseDoMapa: 0 };

    expect(cameraEm(em(2, 1), CELULAR).escala).toBeCloseTo(0.55, 1);
    expect(cameraEm(em(2, 1), semMetodo).escala).toBe(1);
  });

  it('com dois projetos no caminho, o fim também é o mapa', () => {
    const dois = { ...DESKTOP, discos: [disco(DESKTOP, 0), disco(DESKTOP, 2)] };

    expect(cameraEm(em(1, 1), dois)).toEqual(cameraEm(em(2, 1), DESKTOP));
  });
});

describe('o que cabe na tela', () => {
  it('o título, a frase e um disco pequeno cabem nas telas do desenho', () => {
    expect(cabeNaTela(DESKTOP)).toBe(true);
    expect(cabeNaTela(CELULAR)).toBe(true);
  });

  it('com a letra tão grande que a frase seria cortada, não cabe', () => {
    expect(cabeNaTela({ ...CELULAR, fimDoTitulo: 507, frase: 370 })).toBe(false);
  });

  it('com o mapa inteiro pequeno demais para se ver, não cabe', () => {
    // O disco de uma parada caberia, mas os do mapa teriam 19 px.
    const nomeLongo = { ...CELULAR, altura: 560, fraseDoMapa: 320 };

    expect(cabeNaTela(nomeLongo)).toBe(false);
    expect(cabeNaTela({ ...nomeLongo, altura: 640 })).toBe(true);
  });

  it('conta também a frase do mapa', () => {
    expect(cabeNaTela({ ...CELULAR, fraseDoMapa: 620 })).toBe(false);
  });
});

describe('o que aparece em cada momento', () => {
  it('numa parada, só o disco dela, a linha que sai dele e o bot que viaja', () => {
    expect(quadroDe(em(1), 3)).toEqual({
      cena: 1,
      titulo: false,
      mapa: false,
      discos: [false, true, true],
      linhas: [false, true, false],
      bots: [true, false, false],
    });
  });

  it('na primeira, também o título, que sai quando a câmera anda', () => {
    expect(quadroDe(em(0), 3).titulo).toBe(true);
    expect(quadroDe(em(0, 0.2), 3).titulo).toBe(false);
  });

  it('a frase troca no meio do caminho, nos dois sentidos', () => {
    expect(quadroDe(em(0, 0.49), 3).cena).toBe(0);
    expect(quadroDe(em(0, 0.51), 3).cena).toBe(1);
  });

  it('no fim, tudo', () => {
    expect(quadroDe(em(2, 1), 3)).toEqual({
      cena: 3,
      titulo: true,
      mapa: true,
      discos: [true, true, true],
      linhas: [true, true, true],
      bots: [true, true, true],
    });
  });
});

describe('a ronda de um bot no mapa', () => {
  it('sai de um projeto, chega ao seguinte e recomeça', () => {
    const linhas = [0, 1, 2, 3, 4].map((volta) => rondaDo(0, 1 + volta * 3.25, 3).linha);

    expect(linhas).toEqual([0, 1, 2, 0, 1]);
  });

  it('descansa na chegada antes de sair de novo', () => {
    expect(rondaDo(0, 0.3, 3).andou).toBe(0);
    expect(rondaDo(0, 3.24, 3).andou).toBeCloseTo(1);
  });

  it('cada bot começa numa linha', () => {
    expect([0, 1, 2].map((bot) => rondaDo(bot, 1.6, 3).linha)).toEqual([0, 1, 2]);
  });
});
