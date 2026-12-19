// Prova da linha "CSP e cabeçalhos" do CONSTRAINTS.md: o _headers de cada ambiente é igual,
// por comparação exata, à lista de "Cabeçalhos exigidos". A lista é lida do próprio
// CONSTRAINTS.md, e os dois casos abaixo estão escritos por extenso, para o teste não
// depender só da leitura.
// Apagar ou enfraquecer este teste é mudança de regra (CONSTRAINTS.md, piso).
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { gerarCabecalhos } from '../../scripts/cabecalhos.mjs';
import { conferirCabecalhos } from '../../scripts/conferir-cabecalhos.mjs';

const METAS = readFileSync('CONSTRAINTS.md', 'utf8');

const PREVIA = `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-write=(self)
  Cross-Origin-Opener-Policy: same-origin
  X-Frame-Options: DENY
  X-Robots-Tag: noindex
`;

const PRODUCAO = `/*
  Content-Security-Policy: default-src 'none'; script-src 'self' https://static.cloudflareinsights.com; connect-src 'self' https://cloudflareinsights.com; style-src 'self'; img-src 'self'; font-src 'self'; media-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'
  X-Content-Type-Options: nosniff
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), clipboard-write=(self)
  Cross-Origin-Opener-Policy: same-origin
  X-Frame-Options: DENY
`;

describe('cabeçalhos: casos limpos', () => {
  it('a prévia é igual à lista', () => {
    expect(gerarCabecalhos('previa')).toBe(PREVIA);
    expect(conferirCabecalhos(PREVIA, METAS, 'previa')).toEqual([]);
  });

  it('a produção é igual à lista', () => {
    expect(gerarCabecalhos('producao')).toBe(PRODUCAO);
    expect(conferirCabecalhos(PRODUCAO, METAS, 'producao')).toEqual([]);
  });
});

describe('cabeçalhos: casos que violam', () => {
  it.each([
    [
      "um 'unsafe-inline' a mais",
      PREVIA.replace("style-src 'self'", "style-src 'self' 'unsafe-inline'"),
    ],
    ['um curinga no script-src', PREVIA.replace("script-src 'self'", "script-src 'self' *")],
    ['um cabeçalho a menos', PREVIA.replace('  X-Frame-Options: DENY\n', '')],
    ['um cabeçalho a mais', `${PREVIA}  Access-Control-Allow-Origin: *\n`],
    ['uma regra que tira a CSP de uma página', `${PREVIA}/en/*\n  ! Content-Security-Policy\n`],
    ['uma regra a mais depois de uma linha em branco', `${PREVIA}\n/en/*\n  ! X-Frame-Options\n`],
    ['o arquivo cortado no fim', PREVIA.trimEnd()],
    ['a regra só numa pasta', PREVIA.replace('/*', '/pt/*')],
    ['os cabeçalhos da produção', PRODUCAO],
    ['o arquivo vazio', ''],
  ])('acusa na prévia %s', (_caso, texto) => {
    expect(conferirCabecalhos(texto, METAS, 'previa')).not.toEqual([]);
  });

  it('acusa na produção os cabeçalhos da prévia, com o noindex', () => {
    expect(conferirCabecalhos(PREVIA, METAS, 'producao')).not.toEqual([]);
  });
});

describe('cabeçalhos: a lista do CONSTRAINTS.md', () => {
  it('falha quando a lista some do arquivo', () => {
    expect(() => conferirCabecalhos(PREVIA, '# Metas\n', 'previa')).toThrow('Cabeçalhos exigidos');
  });

  it('falha quando aparece uma marca que a leitura não conhece', () => {
    const metas = METAS.replace('[produção: https://static', '[homologação: https://static');
    expect(() => conferirCabecalhos(PREVIA, metas, 'previa')).toThrow('[homologação');
  });
});
