import { useEffect, useState } from "react";
import { LuCopy, LuDownload, LuImageDown } from "react-icons/lu";
import { blocosDaVersao } from "../lib/blocos";
import { gerarTabelasOrcamento, type TabelaImagem } from "../lib/imagemOrcamento";
import { Botao, Modal, useAviso } from "./ui";
import type { Orcamento, VersaoOrcamento } from "../types";

interface Gerada extends TabelaImagem { url: string }

function baixar(t: TabelaImagem) {
  const url = URL.createObjectURL(t.blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = t.arquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Tabelas do orçamento em PNG, com as cores da Atratis, para colar numa
 * apresentação: cada bloco sai como tabela e resumo por canal. Dá para
 * copiar (e colar direto no PowerPoint) ou baixar.
 */
export function BaixarImagemOrcamento({ orcamento, versao, cliente, variante = "secundario" }: {
  orcamento: Orcamento;
  versao: VersaoOrcamento;
  cliente: string | undefined;
  variante?: "primario" | "secundario" | "fantasma";
}) {
  const avisar = useAviso();
  const [aberto, setAberto] = useState(false);
  const [tabelas, setTabelas] = useState<Gerada[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const podeCopiar = typeof window !== "undefined" && "ClipboardItem" in window && !!navigator.clipboard?.write;

  useEffect(() => {
    if (!aberto) return;
    let vivo = true;
    let geradas: Gerada[] = [];
    setTabelas(null);
    setErro(null);
    gerarTabelasOrcamento({
      mesReferencia: orcamento.mes_referencia, blocos: blocosDaVersao(versao.linhas, versao.blocos), cliente,
    })
      .then((ts) => {
        geradas = ts.map((t) => ({ ...t, url: URL.createObjectURL(t.blob) }));
        if (vivo) setTabelas(geradas);
        else geradas.forEach((g) => URL.revokeObjectURL(g.url));
      })
      .catch((e) => vivo && setErro(e instanceof Error ? e.message : String(e)));
    return () => {
      vivo = false;
      geradas.forEach((g) => URL.revokeObjectURL(g.url));
    };
  }, [aberto, orcamento.mes_referencia, versao, cliente]);

  async function copiar(t: Gerada) {
    try {
      await navigator.clipboard.write([new ClipboardItem({ "image/png": t.blob })]);
      avisar(`${t.rotulo} copiada. Cole no PowerPoint com Ctrl+V.`);
    } catch {
      avisar("Não deu para copiar. Use \"Baixar\" e insira a imagem no slide.", "erro");
    }
  }

  return (
    <>
      <Botao variante={variante} onClick={() => setAberto(true)}><LuImageDown /> Tabelas para apresentação</Botao>
      <Modal aberto={aberto} titulo="Tabelas para apresentação" onFechar={() => setAberto(false)} largura={900}
        rodape={<>
          <Botao variante="fantasma" onClick={() => setAberto(false)}>Fechar</Botao>
          {tabelas && tabelas.length > 1 && (
            <Botao onClick={() => tabelas.forEach((t, i) => setTimeout(() => baixar(t), i * 300))}><LuDownload /> Baixar todas</Botao>
          )}
        </>}>
        <div className="pilha">
          <p className="suave">Só as tabelas, com as cores da Atratis e fundo transparente. Copie e cole direto no slide, ou baixe o PNG.</p>
          {erro && <div className="aviso aviso-erro" role="alert"><p>{erro}</p></div>}
          {!tabelas && !erro && <p className="suave">Gerando as tabelas…</p>}
          {tabelas?.map((t) => (
            <figure key={t.arquivo} className="tabela-imagem">
              <figcaption>
                <strong>{t.rotulo}</strong>
                <span className="tabela-imagem-acoes">
                  {podeCopiar && <Botao variante="primario" onClick={() => void copiar(t)}><LuCopy /> Copiar</Botao>}
                  <Botao onClick={() => baixar(t)}><LuDownload /> Baixar PNG</Botao>
                </span>
              </figcaption>
              <img src={t.url} alt={`${t.rotulo} do orçamento`} />
            </figure>
          ))}
        </div>
      </Modal>
    </>
  );
}
