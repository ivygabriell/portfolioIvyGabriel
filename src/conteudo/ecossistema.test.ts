// As paradas do Ecossistema (R-37): os projetos na ordem do conteúdo, e nada quando o caminho tem
// menos de dois.
import { describe, expect, it } from 'vitest';
import { paradasDoEcossistema } from './ecossistema';
import type { Conteudo, Projeto } from './esquemas';
import { carregarConteudo } from './ler';

const nosDois = (texto: string) => ({ pt: texto, en: texto });

function projeto(id: string): Projeto {
  return { id, titulo: nosDois(id), resumo: nosDois('Um resumo.'), estado: 'em-inicio' };
}

type Paradas = NonNullable<Conteudo['site']['ecossistema']>['paradas'];

/** O conteúdo das fixtures com estes projetos e estas paradas; sem paradas, sem o ecossistema. */
async function com(projetos: string[], paradas?: Paradas): Promise<Conteudo> {
  const conteudo = await carregarConteudo(process.cwd(), 'tests/fixtures/conteudo', 'previa');
  if (!conteudo.ok) throw new Error(conteudo.erros.join('\n'));
  const ecossistema = paradas && { ligacao: 'planejada' as const, paradas };
  return {
    ...conteudo.valor,
    projetos: projetos.map(projeto),
    site: { ...conteudo.valor.site, ecossistema },
  };
}

const parada = (id: string) => ({ projeto: id, frase: nosDois(`frase de ${id}`) });

describe('paradas do ecossistema (R-37)', () => {
  it('traz o projeto e a frase de cada parada, na ordem escrita', async () => {
    const paradas = paradasDoEcossistema(
      await com(['banco', 'loja'], [parada('loja'), parada('banco')]),
    );

    expect(paradas.map(({ projeto, frase }) => [projeto.titulo.pt, frase.pt])).toEqual([
      ['loja', 'frase de loja'],
      ['banco', 'frase de banco'],
    ]);
  });

  it('diz qual parada é o método', async () => {
    const paradas = paradasDoEcossistema(
      await com(
        ['loja', 'banco', 'metodo'],
        [parada('loja'), parada('banco'), { ...parada('metodo'), metodo: true }],
      ),
    );

    expect(paradas.map(({ metodo }) => metodo)).toEqual([false, false, true]);
  });

  it('com uma parada só, não há caminho', async () => {
    expect(paradasDoEcossistema(await com(['loja'], [parada('loja')]))).toEqual([]);
  });

  it('o método não conta para o mínimo de dois projetos no caminho', async () => {
    const conteudo = await com(
      ['loja', 'metodo'],
      [parada('loja'), { ...parada('metodo'), metodo: true }],
    );

    expect(paradasDoEcossistema(conteudo)).toEqual([]);
  });

  it('sem o ecossistema no conteúdo, não há paradas', async () => {
    expect(paradasDoEcossistema(await com(['loja', 'banco']))).toEqual([]);
  });
});
