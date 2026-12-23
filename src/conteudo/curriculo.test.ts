import { describe, expect, it } from 'vitest';
import { curriculoDo } from './curriculo';

const PDFS = { pt: '/curriculo/pt.pdf', en: '/curriculo/en.pdf' };

describe('currículo de um idioma (R-12)', () => {
  it('leva o endereço do arquivo do idioma e um nome legível, sem acento nem espaço', () => {
    expect(curriculoDo('pt', 'Pessoa Fictícia', PDFS)).toEqual({
      endereco: '/curriculo/pt.pdf',
      arquivo: 'pessoa-ficticia-curriculo-pt',
    });
    expect(curriculoDo('en', 'Pessoa Fictícia', PDFS)).toEqual({
      endereco: '/curriculo/en.pdf',
      arquivo: 'pessoa-ficticia-resume-en',
    });
  });

  it('sem o arquivo do idioma, não há currículo nele, e o outro continua', () => {
    const soPortugues = { pt: '/curriculo/pt.pdf' };

    expect(curriculoDo('en', 'Pessoa Fictícia', soPortugues)).toBeUndefined();
    expect(curriculoDo('pt', 'Pessoa Fictícia', soPortugues)?.endereco).toBe('/curriculo/pt.pdf');
  });

  it.each([
    ['sinais e barras', '../Zoë  d’Ávila / Souza.pdf', 'zoe-d-avila-souza-pdf-curriculo-pt'],
    ['nenhuma letra latina', '名前', 'curriculo-pt'],
  ])('um nome com %s vira só letras, números e hífen', (_caso, nome, arquivo) => {
    expect(curriculoDo('pt', nome, PDFS)?.arquivo).toBe(arquivo);
  });
});
