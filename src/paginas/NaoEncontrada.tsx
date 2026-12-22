// A página não encontrada de um idioma (R-30), como na tela registrada
// (processo/telas/tela-404-*.png). Não tem ilha: funciona igual sem JavaScript.
import { INICIO, OUTRO, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { PecaTela } from '../pecas/PecaTela';
import { Cabecalho } from './Cabecalho';

interface Propriedades {
  idioma: Idioma;
  nome: string;
  /** Sem projetos, a seção não existe no início, e o link até ela some. */
  temProjetos: boolean;
}

export function NaoEncontrada({ idioma, nome, temProjetos }: Propriedades) {
  const textos = TEXTOS[idioma].naoEncontrada;
  return (
    <>
      <Cabecalho idioma={idioma} idiomas={[OUTRO[idioma]]}>
        <a className="cabecalho-nome" href={INICIO[idioma]}>
          {nome}
        </a>
      </Cabecalho>
      <main className="nao-encontrada">
        <p className="nao-encontrada-numero" aria-hidden="true">
          404
        </p>
        <div className="nao-encontrada-peca" aria-hidden="true">
          <PecaTela
            estado="desligada"
            pequenaAte={767}
            atras={<path className="nao-encontrada-cabo" d="M172 88 200 122" />}
            frente={
              <g className="nao-encontrada-selo">
                <circle className="nao-encontrada-erro" cx="6" cy="14" r="23" />
                <path className="nao-encontrada-x" d="M0-4 12 8M12-4 0 8" />
                <text className="nao-encontrada-selo-numero" x="6" y="25">
                  404
                </text>
              </g>
            }
          />
        </div>
        <div className="nao-encontrada-texto">
          <h1 className="nao-encontrada-mensagem">{textos.mensagem}</h1>
          <p className="nao-encontrada-explicacao">{textos.explicacao}</p>
          <div className="nao-encontrada-acoes">
            <a className="botao botao-principal nao-encontrada-voltar" href={INICIO[idioma]}>
              {textos.voltar}
            </a>
            {temProjetos && (
              <a className="link" href={`${INICIO[idioma]}#projetos`}>
                {textos.verProjetos}
              </a>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
