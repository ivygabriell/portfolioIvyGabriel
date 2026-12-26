// As linhas do mapa (tracos.ts) começam e acabam no meio dos discos, que o Ecossistema.css põe no
// lugar. As fixtures têm dois projetos no caminho: o desenho de três só é conferido aqui.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { lugaresPara, TELAS, TRACOS } from './tracos';

const [celular = '', desktop = ''] = readFileSync(
  'src/secoes/ecossistema/Ecossistema.css',
  'utf8',
).split('@media (width >= 1000px)');
const CSS = { celular, desktop };

/** O centro do disco, na ordem em que o SVG o escreve: esquerda e alto, em porcentagem. */
function centro(tela: (typeof TELAS)[number], lugar: string): string {
  const [, regra = ''] = CSS[tela].split(`.ecossistema-no-${lugar} {`);
  const valor = (qual: string) => new RegExp(`\\b${qual}: ([\\d.]+)%`).exec(regra)?.[1];
  return `${valor('left')} ${valor('top')}`;
}

describe('linhas do mapa', () => {
  it.each(TELAS.flatMap((tela) => [2, 3].map((projetos) => [tela, projetos] as const)))(
    'no %s, com %i projetos, cada linha vai de um disco ao seguinte, e a última volta',
    (tela, projetos) => {
      const lugares = lugaresPara(projetos) ?? [];
      const pontas = TRACOS[tela].linhas[projetos]?.map((d) => {
        const numeros = d.match(/[\d.]+/g) ?? [];
        return [numeros.slice(0, 2).join(' '), numeros.slice(-2).join(' ')];
      });

      expect(lugares).toHaveLength(projetos);
      expect(pontas).toEqual(
        lugares.map((lugar, i) => [
          centro(tela, lugar),
          centro(tela, lugares[(i + 1) % projetos] ?? ''),
        ]),
      );
    },
  );
});
