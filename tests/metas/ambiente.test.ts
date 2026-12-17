// Prova do "Ambiente explícito" do CONSTRAINTS.md: o build só começa com um AMBIENTE
// conhecido e com o CF_ANALYTICS_TOKEN no lugar certo. Os casos pelo comando ficam em
// tests/metas/build.test.ts.
import { describe, expect, it } from 'vitest';
import { lerAmbiente } from '../../scripts/ambiente.mjs';

const PRODUCAO = {
  AMBIENTE: 'producao',
  SITE_URL: 'https://portfolio.test',
  CF_ANALYTICS_TOKEN: 'token-falso',
};

describe('ambiente: casos limpos', () => {
  it('aceita a prévia só com o AMBIENTE, com um endereço reservado', () => {
    expect(lerAmbiente({ AMBIENTE: 'previa' })).toEqual({
      ambiente: 'previa',
      siteUrl: 'https://previa.test',
      token: null,
    });
  });

  it('usa o SITE_URL da prévia quando ele vem', () => {
    const site = lerAmbiente({ AMBIENTE: 'previa', SITE_URL: 'https://ramo.portfolio.test' });
    expect(site.siteUrl).toBe('https://ramo.portfolio.test');
  });

  it('trata o CF_ANALYTICS_TOKEN vazio como ausente na prévia', () => {
    expect(lerAmbiente({ AMBIENTE: 'previa', CF_ANALYTICS_TOKEN: '' }).token).toBeNull();
  });

  it('aceita a produção com o endereço e o token', () => {
    expect(lerAmbiente(PRODUCAO)).toEqual({
      ambiente: 'producao',
      siteUrl: 'https://portfolio.test',
      token: 'token-falso',
    });
  });

  it('tira a barra do fim do SITE_URL', () => {
    const site = lerAmbiente({ ...PRODUCAO, SITE_URL: 'https://portfolio.test/' });
    expect(site.siteUrl).toBe('https://portfolio.test');
  });
});

describe('ambiente: casos que violam', () => {
  it('recusa o AMBIENTE ausente e diz como rodar', () => {
    expect(() => lerAmbiente({})).toThrow(/AMBIENTE não foi definido.*AMBIENTE=previa/s);
  });

  it('recusa o AMBIENTE vazio', () => {
    expect(() => lerAmbiente({ AMBIENTE: '' })).toThrow('AMBIENTE não foi definido');
  });

  it.each(['preview', 'Producao', 'produção', ' previa', 'toString'])(
    'recusa o AMBIENTE desconhecido "%s"',
    (valor) => {
      expect(() => lerAmbiente({ ...PRODUCAO, AMBIENTE: valor })).toThrow(
        `AMBIENTE="${valor}" não existe`,
      );
    },
  );

  it.each([undefined, ''])('recusa a produção com o token %j', (token) => {
    expect(() => lerAmbiente({ ...PRODUCAO, CF_ANALYTICS_TOKEN: token })).toThrow(
      'AMBIENTE=producao pede o CF_ANALYTICS_TOKEN',
    );
  });

  it('recusa a prévia com o token', () => {
    expect(() => lerAmbiente({ AMBIENTE: 'previa', CF_ANALYTICS_TOKEN: 'token-falso' })).toThrow(
      'AMBIENTE=previa não aceita o CF_ANALYTICS_TOKEN',
    );
  });

  it.each([' ', 'token falso', '"token"', '<token>'])('recusa o token malformado %j', (token) => {
    expect(() => lerAmbiente({ ...PRODUCAO, CF_ANALYTICS_TOKEN: token })).toThrow(
      'CF_ANALYTICS_TOKEN só aceita letras, números e hífen',
    );
  });

  it('não mostra o token na mensagem de erro', () => {
    expect(() => lerAmbiente({ ...PRODUCAO, CF_ANALYTICS_TOKEN: 'valor colado' })).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('valor colado') }),
    );
  });

  it('recusa a produção sem o SITE_URL', () => {
    expect(() => lerAmbiente({ ...PRODUCAO, SITE_URL: undefined })).toThrow(
      'AMBIENTE=producao pede o SITE_URL',
    );
  });

  it.each([
    'portfolio.test',
    'http://portfolio.test',
    'https://portfolio.test/pt/',
    'https://portfolio.test?a=1',
    'https://portfolio.test#a',
    'https://pessoa@portfolio.test',
    'javascript:alert(1)',
  ])('recusa o SITE_URL "%s"', (url) => {
    expect(() => lerAmbiente({ ...PRODUCAO, SITE_URL: url })).toThrow(
      'SITE_URL precisa ser só https:// e o domínio',
    );
  });
});
