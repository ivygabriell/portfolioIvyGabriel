// A viagem pelos projetos (R-37). A seção fica alta, e a cena, presa à tela: quanto se rolou diz
// onde a câmera está, nos dois sentidos, e a rolagem é sempre a do navegador. Sem JavaScript, com
// menos movimento ou quando a frase não caberia inteira, fica o mapa parado, com as frases em lista.
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useOlhos } from '../../bots/olhos';
import { useMovimento } from '../../ilhas/movimento';
import { cabeNaTela, cameraEm, momentoDa, quadroDe, type Quadro } from './camera';
import { Frases } from './Frases';
import { Mapa, type Parada } from './Mapa';
import { acharPalco, medir, porOMapa, porOsBots, quantoRolou, soltar, type Palco } from './palco';

export interface PropriedadesDaViagem {
  paradas: Parada[];
}

// A mesma pergunta do Ecossistema.css, que já deixa a altura da viagem guardada antes de este
// arquivo chegar.
const PODE_VIAJAR =
  '(scripting: enabled) and (prefers-reduced-motion: no-preference) and (height >= 30em)';

function assinar(avisar: () => void): () => void {
  const consulta = matchMedia(PODE_VIAJAR);
  consulta.addEventListener('change', avisar);
  return () => consulta.removeEventListener('change', avisar);
}

// Os bots do mapa parado estão onde a ronda está neste segundo: ela continua dali.
const COMECO = 1.6;

type NaTela = Quadro & { saiuDe: number[] };

/** Desenha o momento da rolagem e devolve o que mudou para o React, ou nada se a frase não cabe. */
function desenhar(palco: Palco, segundos: number): NaTela | undefined {
  const medidas = medir(palco);
  if (!cabeNaTela(medidas)) return undefined;
  const projetos = medidas.discos.length;
  const momento = momentoDa(quantoRolou(palco), projetos);
  const saiuDe = porOsBots(palco, momento, medidas, segundos);
  porOMapa(palco, cameraEm(momento, medidas));
  return { ...quadroDe(momento, projetos), saiuDe };
}

export function Viagem({ paradas }: PropriedadesDaViagem) {
  const cena = useRef<HTMLDivElement>(null);
  const anima = useMovimento(cena);
  useOlhos(cena, anima);
  const pode = useSyncExternalStore(
    assinar,
    () => matchMedia(PODE_VIAJAR).matches,
    () => undefined,
  );
  const [cabe, setCabe] = useState(true);
  const [quadro, setQuadro] = useState<NaTela>();
  const segundos = useRef(COMECO);
  const viaja = pode === true && cabe;

  // Uma janela de outro tamanho pode caber: tenta de novo.
  useEffect(() => {
    const tentar = () => setCabe(true);
    addEventListener('resize', tentar);
    return () => removeEventListener('resize', tentar);
  }, []);

  // Antes de a tela aparecer, para a cena nunca ser vista fora do lugar.
  useLayoutEffect(() => {
    const palco = cena.current && acharPalco(cena.current);
    if (!viaja || !palco) return;
    let visto = '';
    let quadroPedido = 0;
    const passo = () => {
      const novo = desenhar(palco, segundos.current);
      if (!novo) return setCabe(false);
      // O React só entra quando algo aparece, some ou muda de cor.
      const chave = JSON.stringify(novo);
      if (chave !== visto) setQuadro(novo);
      visto = chave;
    };
    passo();
    // Fora da tela não há quadros, e a janela nova também precisa caber.
    addEventListener('resize', passo);
    if (anima) {
      let antes = performance.now();
      quadroPedido = requestAnimationFrame(function mover(agora) {
        // Um quadro que demorou não faz os bots saltarem.
        segundos.current += Math.min(0.04, Math.max(0, (agora - antes) / 1000));
        antes = agora;
        passo();
        quadroPedido = requestAnimationFrame(mover);
      });
    }
    return () => {
      removeEventListener('resize', passo);
      cancelAnimationFrame(quadroPedido);
      soltar(palco);
    };
  }, [viaja, anima]);

  const resposta = viaja ? 'sim' : 'nao';
  // No HTML do build ainda não se sabe.
  const estado = pode === undefined ? undefined : resposta;
  const naTela = viaja ? quadro : undefined;
  const caminho = paradas.filter(({ metodo }) => !metodo);
  const daVez = naTela && (caminho[naTela.cena] ?? paradas.find(({ metodo }) => metodo));

  return (
    <div
      ref={cena}
      className="ecossistema-cena"
      data-viagem={estado}
      data-titulo={naTela && !naTela.titulo ? 'fora' : undefined}
    >
      <Mapa
        paradas={paradas}
        quadro={naTela}
        chegouA={anima ? naTela?.cena : undefined}
        saiuDe={naTela?.saiuDe}
      />
      <Frases paradas={paradas} naVez={daVez?.id} />
    </div>
  );
}
