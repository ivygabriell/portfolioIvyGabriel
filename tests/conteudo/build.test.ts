// Controle positivo do conteúdo (R-04 e CONSTRAINTS.md, "Ambiente explícito"): o npm run build
// de verdade, numa cópia do projeto. A produção recusa o conteúdo de exemplo de conteudo/ e
// aceita o conteúdo limpo de tests/fixtures/conteudo/.
import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import projetoFicticio from '../fixtures/conteudo/projetos/projeto-ficticio';
import { copiarProjeto, PREVIA, PRODUCAO, type Projeto } from '../apoio/projeto';

let projeto: Projeto;

beforeAll(() => {
  projeto = copiarProjeto();
  cpSync(resolve('conteudo'), join(projeto.raiz, 'conteudo'), { recursive: true });
});

afterAll(() => projeto.remover());

describe('npm run build com o conteúdo', () => {
  it('a produção sobre conteudo/, que é de exemplo, falha e cita o arquivo', () => {
    const r = projeto.npmRun('build', { ...PRODUCAO, CONTEUDO: '' });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      'conteudo/site.ts: exemplo: conteúdo de exemplo não vai para a produção',
    );
    expect(existsSync(join(projeto.raiz, 'dist/index.html'))).toBe(false);
  });

  it('a produção sobre a fixture limpa passa', () => {
    const r = projeto.npmRun('build', PRODUCAO);

    expect(r.codigo, r.saida).toBe(0);
    for (const idioma of ['pt', 'en'] as const) {
      const html = readFileSync(join(projeto.raiz, `dist/${idioma}/index.html`), 'utf8');
      const { titulo, cliente } = projetoFicticio;
      const { nome, autorizacao } = cliente;
      expect(html).toContain(titulo[idioma]);
      // O cliente ainda não é mostrado (#193), e a autorização dele nunca é.
      expect(html).not.toContain(nome);
      expect(html).not.toContain(autorizacao.data);
      expect(html).not.toContain(autorizacao.forma);
    }
  });

  it('a prévia sobre conteudo/ passa', () => {
    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: '' });

    expect(r.codigo, r.saida).toBe(0);
  });

  it('um campo novo errado em cada tipo de arquivo falha, e cita o arquivo e o campo', () => {
    const pasta = 'conteudo-quebrado';
    cpSync(resolve('tests/fixtures/conteudo'), join(projeto.raiz, pasta), { recursive: true });
    const trocar = (arquivo: string, de: string, para: string) => {
      const texto = readFileSync(join(projeto.raiz, pasta, arquivo), 'utf8');
      expect(texto, arquivo).toContain(de);
      projeto.escrever(`${pasta}/${arquivo}`, texto.replace(de, para));
    };
    trocar('site.ts', "projeto: 'projeto-ficticio'", "projeto: 'projeto-que-nao-existe'");
    trocar('projetos/projeto-minimo.ts', 'resumo:', 'resumoErrado:');
    trocar('experiencias/desenvolvimento-ficticio.ts', 'itens:', 'itensErrados:');
    trocar('certificacoes/curso-ficticio.ts', 'grupos:', 'gruposErrados:');

    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: pasta });

    expect(r.codigo, r.saida).toBe(1);
    for (const erro of [
      'site.ts: ecossistema.paradas[0].projeto: "projeto-que-nao-existe" não existe',
      'projetos/projeto-minimo.ts: resumo: obrigatório, e está faltando',
      'experiencias/desenvolvimento-ficticio.ts: itens: obrigatório, e está faltando',
      'certificacoes/curso-ficticio.ts: grupos: obrigatório, e está faltando',
    ])
      expect(r.saida).toContain(`${pasta}/${erro}`);
    expect(existsSync(join(projeto.raiz, 'dist/index.html'))).toBe(false);
  });

  it('uma aspa a mais falha, dizendo a linha e o que conferir', () => {
    const pasta = 'conteudo-com-aspa';
    cpSync(resolve('tests/fixtures/conteudo'), join(projeto.raiz, pasta), { recursive: true });
    projeto.escrever(`${pasta}/site.ts`, "export default {\n  a: 1,\n  en: 'I'm here',\n};\n");

    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: pasta });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      `${pasta}/site.ts: não deu para ler: confira a linha 3 e a anterior: pode faltar uma vírgula`,
    );
  });

  it('uma palavra sem aspas falha, dizendo a linha', () => {
    const pasta = 'conteudo-sem-aspas';
    cpSync(resolve('tests/fixtures/conteudo'), join(projeto.raiz, pasta), { recursive: true });
    projeto.escrever(`${pasta}/site.ts`, 'export default {\n  a: 1,\n  estado: concluido,\n};\n');

    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: pasta });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain(
      `${pasta}/site.ts: não deu para ler: confira a linha 3: falta pôr uma palavra entre aspas`,
    );
  });

  it('a CONTEUDO fora do repositório falha antes de gerar as páginas', () => {
    const r = projeto.npmRun('build', { ...PREVIA, CONTEUDO: '../conteudo' });

    expect(r.codigo, r.saida).toBe(1);
    expect(r.saida).toContain('CONTEUDO precisa ser uma pasta dentro do repositório');
    expect(existsSync(join(projeto.raiz, 'dist/index.html'))).toBe(false);
  });
});
