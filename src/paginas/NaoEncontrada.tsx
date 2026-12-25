// A página não encontrada de um idioma (R-30): um 404 gigante, com o bot no lugar do zero, e o
// caminho de volta. Não tem ilha: nada se move, e funciona igual sem JavaScript.
import { Bot } from '../bots/Bot';
import type { Olhar } from '../bots/olhos';
import { INICIO, TEXTOS } from '../idiomas/textos';
import type { Idioma } from '../idiomas/tipos';
import { Cabecalho } from './Cabecalho';
import { LinkDaMarca } from './Marca';

/** O texto fica embaixo do bot, à esquerda. */
const PARA_O_TEXTO: Olhar = { giro: -0.16, inclinacao: -0.34 };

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
      <Cabecalho idioma={idioma}>
        <LinkDaMarca nome={nome} href={INICIO[idioma]} />
      </Cabecalho>
      <main className="nao-encontrada">
        {/* É desenho: quem ouve recebe o h1, que diz a mesma coisa. */}
        <div className="nao-encontrada-numero" aria-hidden="true">
          <span>4</span>
          <div className="nao-encontrada-zero">
            <Bot cor="topo" olhar={PARA_O_TEXTO} />
          </div>
          <span>4</span>
        </div>
        <div className="nao-encontrada-texto">
          <div>
            <h1 className="nao-encontrada-mensagem">{textos.mensagem}</h1>
            <p className="nao-encontrada-explicacao">{textos.explicacao}</p>
          </div>
          <div className="nao-encontrada-acoes">
            <a className="botao botao-principal nao-encontrada-voltar" href={INICIO[idioma]}>
              {textos.voltar}
            </a>
            {temProjetos && (
              <a className="nao-encontrada-projetos" href={`${INICIO[idioma]}#projetos`}>
                {textos.verProjetos}
              </a>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
