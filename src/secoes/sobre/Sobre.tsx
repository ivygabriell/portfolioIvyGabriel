// A seção sobre mim (R-19): o texto, o prêmio e o crachá com as qualidades. O que falta no conteúdo
// some. Só o crachá se mexe, e por isso só ele é uma ilha.
import type { Premio } from '../../conteudo/esquemas';
import { langDoTexto, TEXTOS } from '../../idiomas/textos';
import type { Idioma } from '../../idiomas/tipos';
import { LugarDaIlha } from '../../ilhas/LugarDaIlha';
import { Secao, type PropriedadesDaSecao } from '../Secao';
import { Cracha, type PropriedadesDoCracha } from './Cracha';
import { Medalha } from './Medalha';

function BlocoDoPremio({ idioma, premio }: { idioma: Idioma; premio: Premio }) {
  const textos = TEXTOS[idioma].sobre;
  const colocacao = textos.ordinal(premio.colocacao);
  return (
    <div className="sobre-premio">
      <Medalha lugar={colocacao} />
      <div>
        {/* Num nó só: o Chromium tira do nome os nós que só têm espaço. */}
        <h3>{`${colocacao} ${textos.lugar} ${premio.evento[idioma]}`}</h3>
        <p className="sobre-frase">
          {premio.duracao[idioma]}: {premio.frase[idioma]} {premio.valor[idioma]}.
        </p>
        {premio.link && (
          <a className="link link-externo sobre-link" href={premio.link}>
            {textos.verPost}
            <span className="so-leitor">{` ${textos.sobreOPremio}`}</span>
          </a>
        )}
      </div>
    </div>
  );
}

export function Sobre({ idioma, conteudo }: PropriedadesDaSecao) {
  const { sobreMim, topo } = conteudo.site;
  const { texto, softSkills, premio } = sobreMim;
  const cracha: PropriedadesDoCracha = {
    nome: topo.nome,
    titulo: topo.titulo[idioma],
    langDoTitulo: langDoTexto(topo.titulo),
    qualidades: softSkills.map((qualidade) => qualidade[idioma]),
  };
  return (
    <Secao id="sobre-mim" idioma={idioma} className="sobre" frase={TEXTOS[idioma].sobre.frase}>
      <div className="sobre-colunas">
        {(texto ?? premio) && (
          <div className="sobre-coluna">
            {texto && (
              <div className="sobre-texto">
                {texto.map((paragrafo) => (
                  <p key={paragrafo.pt}>{paragrafo[idioma]}</p>
                ))}
              </div>
            )}
            {premio && <BlocoDoPremio idioma={idioma} premio={premio} />}
          </div>
        )}
        <LugarDaIlha secao="sobre" propriedades={cracha}>
          <Cracha
            nome={cracha.nome}
            titulo={cracha.titulo}
            langDoTitulo={cracha.langDoTitulo}
            qualidades={cracha.qualidades}
          />
        </LugarDaIlha>
      </div>
    </Secao>
  );
}
