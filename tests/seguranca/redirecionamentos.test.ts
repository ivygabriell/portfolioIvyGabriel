// Prova da linha "Redirecionamentos fixos" do CONSTRAINTS.md: nenhum destino sai do site
// nem é montado a partir do endereço pedido. As respostas por HTTP estão em
// tests/seguranca/hospedagem.test.ts.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { conferirRedirecionamentos } from '../../scripts/conferir-redirecionamentos.mjs';

describe('redirecionamentos: casos limpos', () => {
  it('a lista do site só tem destinos fixos', () => {
    expect(conferirRedirecionamentos(readFileSync('public/_redirects', 'utf8'))).toEqual([]);
  });

  it.each(['/es /pt/', '/es/* /pt/ 302', '# um comentário\n\n  /es   /pt/#projetos  301 '])(
    'aceita "%s"',
    (texto) => {
      expect(conferirRedirecionamentos(texto)).toEqual([]);
    },
  );
});

describe('redirecionamentos: casos que violam', () => {
  it.each([
    ['outro domínio', '/es https://evil.com/ 302'],
    ['outro domínio sem o protocolo', '/es //evil.com 302'],
    ['barra invertida', '/es /\\evil.com 302'],
    ['caminho que vira // depois de resolvido', '/es /.//evil.com 302'],
    ['caminho que volta e vira //', '/es /pt/..//evil.com 302'],
    ['o :splat no destino', '/es/* /pt/:splat 302'],
    ['um marcador no destino', '/:lingua/ /pt/?de=:lingua 302'],
    ['destino sem a barra', '/es pt/ 302'],
    ['só a barra', '/es / 302'],
    ['uma linha sem destino', '/es'],
    ['uma linha com campos a mais', '/es /pt/ 302 Country=es'],
    ['o código 200, que serve outra página sem redirecionar', '/es /pt/ 200'],
    ['uma linha ruim depois de uma boa', '/es /pt/ 302\n/fr //evil.com 302'],
  ])('acusa %s', (_caso, texto) => {
    expect(conferirRedirecionamentos(texto)).toHaveLength(1);
  });

  it.each(['', '# só comentário\n'])('falha quando não há nenhuma regra para conferir', (texto) => {
    expect(() => conferirRedirecionamentos(texto)).toThrow('nenhum redirecionamento');
  });
});
