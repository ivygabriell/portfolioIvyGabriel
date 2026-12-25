// A conta do conserto (R-38), sem navegador: dado o tempo, onde estão a letra e o bot.
import { describe, expect, it } from 'vitest';
import tokens from '../../estilos/tokens.json';
import { botEm, CAI, fimDoConserto, letraEm, puloEm, tempos, type Medidas } from './conserto';

// A letra fica 200 px acima do chão e deita 80 px à direita; o posto do bot fica 60 px à esquerda.
const MEDIDAS: Medidas = { vaga: 80, chao: 200, posto: -60, raio: 30, altura: 100, lado: 40 };
const PARADA = { x: 0, y: 0, giro: 0 };

describe('a letra', () => {
  it('antes de cair e depois do conserto, está no lugar dela', () => {
    expect(letraEm(-100, 0, MEDIDAS)).toEqual(PARADA);
    expect(letraEm(fimDoConserto(0), 0, MEDIDAS)).toEqual(PARADA);
    expect(letraEm(fimDoConserto(3), 3, MEDIDAS)).toEqual(PARADA);
  });

  it('cai no tempo do catálogo e deita na vaga, encostada no chão', () => {
    expect(`${CAI}ms`).toBe(tokens.duracao['letra-cai'].$value);
    // Deitada, quem encosta no chão é a beirada direita: 200 menos os 40 dela.
    const { x, y, giro } = letraEm(CAI, 0, MEDIDAS);
    expect(x).toBe(80);
    expect(y).toBeCloseTo(160);
    expect(giro).toBe(90);
  });

  it('nunca passa do chão, nem na queda, nem no colo do bot', () => {
    const fundos = Array.from({ length: fimDoConserto(0) / 10 }, (_, i) => {
      const { y, giro } = letraEm(i * 10, 0, MEDIDAS);
      const radianos = (giro * Math.PI) / 180;
      return y + 50 * Math.cos(radianos) + 40 * Math.sin(radianos);
    });

    expect(Math.max(...fundos)).toBeLessThanOrEqual(200.001);
  });

  it('espera a vez dela no chão: os quatro bots consertam em ordem', () => {
    const chegadas = [0, 1, 2, 3].map((vez) => tempos(vez).desce);

    expect(chegadas).toEqual(chegadas.toSorted((a, b) => a - b));
    expect(new Set(chegadas).size).toBe(4);
    expect(letraEm(tempos(3).pega, 3, MEDIDAS).giro).toBe(90);
    expect(letraEm(tempos(3).pega, 0, MEDIDAS).giro).toBeLessThan(90);
  });
});

describe('o bot', () => {
  it('começa e termina no posto, sem marca do movimento', () => {
    const comeco = botEm(-100, 0, MEDIDAS);
    expect(comeco.x).toBeCloseTo(0);
    expect(comeco.y).toBeCloseTo(0);
    expect(comeco.amasso).toBe(0);
    const fim = botEm(fimDoConserto(0), 0, MEDIDAS);
    expect(fim.x).toBeCloseTo(0);
    expect(fim.y).toBeCloseTo(0);
    expect(fim.amasso).toBeCloseTo(0, 1);
  });

  it('entra embaixo da letra deitada, com ela na cabeça', () => {
    const { sobe } = tempos(0);
    const bot = botEm(sobe, 0, MEDIDAS);
    const letra = letraEm(sobe, 0, MEDIDAS);

    // A vaga fica a 140 px do posto. A letra encosta no alto do bot, que tem 60 px.
    expect(bot.x).toBe(140);
    expect(bot.y).toBeCloseTo(0);
    const radianos = (letra.giro * Math.PI) / 180;
    const fundo = letra.y + 50 * Math.cos(radianos) + 40 * Math.sin(radianos);
    expect(fundo).toBeCloseTo(200 - 60);
  });

  it('sobe com a letra até o lugar dela, sem a cobrir', () => {
    const { x, y } = botEm(tempos(0).desce, 0, MEDIDAS);

    expect(x).toBe(60);
    // O alto do bot para 2 px abaixo do pé da letra: 200 - 60 - 88 = 50 + 2.
    expect(200 - 60 + y).toBeCloseTo(52);
  });

  it('com o título colado no chão, não desce para dentro dele', () => {
    const { y } = botEm(tempos(0).desce, 0, { ...MEDIDAS, chao: 90 });

    expect(y).toBeCloseTo(0);
  });

  it('o último volta ao posto em menos de 5 s: a queda começa sozinha (WCAG 2.2.2)', () => {
    // A última letra cai 300 ms depois da primeira.
    expect(300 + fimDoConserto(3)).toBeLessThan(5000);
  });

  it('pula no lugar e volta ao chão', () => {
    expect(puloEm(0, 30).y).toBeCloseTo(0);
    expect(puloEm(250, 30).y).toBeCloseTo(-36);
    expect(puloEm(500, 30).y).toBeCloseTo(0);
    expect(puloEm(600, 30).amasso).toBeGreaterThan(0);
  });
});
