// A seção de quem constrói (R-38): o título gigante, a mensagem sobre o trabalho com IA, quem decide
// e os quatro bots. Tudo sai do build parado e completo; o que se mexe é a ilha, a Obra.tsx.
import { TEXTOS } from '../../idiomas/textos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { BOTS, letrasQueCaem } from './letras';
import { Obra, type PropriedadesDaObra } from './Obra';

/**
 * O leitor de tela lê o nome da seção, inteiro. As letras à vista são desenho, uma a uma, para
 * poderem cair: quem as escreve é o CSS, com o data-letra, e o texto do h2 continua um só. Só as
 * da última palavra caem, e cada uma já tem a cor do bot que a conserta.
 */
function Titulo({ nome }: { nome: string }) {
  const palavras = nome.toUpperCase().split(' ');
  const caem = letrasQueCaem(palavras.at(-1) ?? '');
  return (
    <>
      <span className="so-leitor">{nome}</span>
      {palavras.map((palavra, linha) => (
        <span key={linha} className="quem-constroi-palavra" aria-hidden="true">
          {[...palavra].map((letra, i) => (
            <span
              key={i}
              className="quem-constroi-letra"
              data-letra={letra}
              data-conserta={linha === palavras.length - 1 ? BOTS[caem.indexOf(i)] : undefined}
            />
          ))}
        </span>
      ))}
    </>
  );
}

/** O conteúdo já garante que o destaque aparece na mensagem, uma vez só. */
function Mensagem({ texto, destaque }: { texto: string; destaque?: string }) {
  if (!destaque) return texto;
  const [antes, depois] = texto.split(destaque);
  return (
    <>
      {antes}
      <strong>{destaque}</strong>
      {depois}
    </>
  );
}

export function QuemConstroi({ idioma, conteudo }: PropriedadesDaSecao) {
  const { mensagem, destaque, quemDecide, bots } = conteudo.site.quemConstroi;
  const obra: PropriedadesDaObra = {
    bots: BOTS.map((cor) => ({
      cor,
      nome: bots[cor].nome[idioma],
      funcao: bots[cor].funcao[idioma],
    })),
    derrubar: TEXTOS[idioma].quemConstroi.derrubar,
  };
  return (
    <Secao
      id="quem-constroi"
      idioma={idioma}
      className="quem-constroi"
      titulo={<Titulo nome={TEXTOS[idioma].secoes['quem-constroi']} />}
    >
      <div className="quem-constroi-fala">
        <p className="quem-constroi-mensagem">
          <Mensagem texto={mensagem[idioma]} destaque={destaque?.[idioma]} />
        </p>
        <p className="quem-constroi-decide">{quemDecide[idioma]}</p>
      </div>
      <LugarDaIlha secao="quem-constroi" propriedades={obra}>
        <Obra bots={obra.bots} derrubar={obra.derrubar} />
      </LugarDaIlha>
    </Secao>
  );
}
