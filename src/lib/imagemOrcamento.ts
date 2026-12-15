// Tabelas do orçamento em PNG para colar numa apresentação (PowerPoint):
// só as tabelas, sem título nem quadro de texto, com as cores da Atratis.
// Para cada bloco de boleto saem duas imagens: a tabela Projeto × Canal ×
// Objetivo × Investimento e o resumo por canal. Fundo transparente fora das
// células, para assentar em qualquer slide. Desenhadas num <canvas>.
import { formatarPct, type BlocoExibido } from "./blocos";
import { formatarMes } from "./dinheiro";
import { moedaCurta } from "./pi";

export interface TabelaImagem {
  /** Ex.: "Geral · tabela", "Revista · por canal". */
  rotulo: string;
  arquivo: string;
  blob: Blob;
}

const ESCALA = 3; // nítida mesmo ampliada no slide
const FONTE = "MontserratImagem";

// Cores da Atratis.
const LARANJA = "#EE4723";
const TINTA = "#232427";
const CINZA = "#F3F4F6";
const BORDA = "#D9DCE1";
const BRANCO = "#FFFFFF";

const COLS = { projeto: 150, numero: 30, canal: 100, objetivo: 136, campanha: 108, projetoValor: 108, pct: 92 };
const LARGURA_TABELA = Object.values(COLS).reduce((a, b) => a + b, 0);
const ALTURA_LINHA = 28;
const ALTURA_CAB = 40;
const ALTURA_FAIXA = 26;
const LARGURA_RESUMO = 300;

let fontes: Promise<void> | null = null;
function carregarFontes(): Promise<void> {
  fontes ??= (async () => {
    const pares: [string, string][] = [["400", "/fonts/Montserrat-Regular.ttf"], ["700", "/fonts/Montserrat-Bold.ttf"]];
    for (const [peso, url] of pares) {
      const f = new FontFace(FONTE, `url(${url})`, { weight: peso });
      await f.load();
      document.fonts.add(f);
    }
  })();
  fontes.catch(() => { fontes = null; });
  return fontes;
}

const fonte = (tamanho: number, negrito = false) => `${negrito ? 700 : 400} ${tamanho}px ${FONTE}, Arial, sans-serif`;

function quebrar(ctx: CanvasRenderingContext2D, texto: string, largura: number): string[] {
  const linhas: string[] = [];
  let atual = "";
  for (const palavra of texto.split(/\s+/)) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (ctx.measureText(teste).width <= largura || !atual) atual = teste;
    else { linhas.push(atual); atual = palavra; }
  }
  linhas.push(atual);
  return linhas;
}

/** Texto numa caixa, diminuindo a fonte se não couber. */
function texto(ctx: CanvasRenderingContext2D, t: string, x: number, y: number, w: number, h: number,
  o: { tamanho?: number; negrito?: boolean; cor?: string; alinhar?: "center" | "right" | "left" } = {}) {
  let tamanho = o.tamanho ?? 11.5;
  let linhas: string[] = [];
  for (; tamanho >= 7; tamanho -= 0.5) {
    ctx.font = fonte(tamanho, o.negrito);
    linhas = quebrar(ctx, t, w - 12);
    if (linhas.length * tamanho * 1.25 <= h - 4 && linhas.every((l) => ctx.measureText(l).width <= w - 8)) break;
  }
  ctx.fillStyle = o.cor ?? TINTA;
  ctx.textBaseline = "middle";
  const alinhar = o.alinhar ?? "center";
  ctx.textAlign = alinhar;
  const tx = alinhar === "center" ? x + w / 2 : alinhar === "right" ? x + w - 10 : x + 10;
  const altura = linhas.length * tamanho * 1.25;
  linhas.forEach((l, i) => ctx.fillText(l, tx, y + h / 2 - altura / 2 + tamanho * 1.25 * (i + 0.5)));
}

function celula(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, fundo: string, borda = BORDA) {
  ctx.fillStyle = fundo;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = borda;
  ctx.lineWidth = 0.75;
  ctx.strokeRect(x + 0.375, y + 0.375, w - 0.75, h - 0.75);
}

function novaTela(largura: number, altura: number) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(largura * ESCALA);
  canvas.height = Math.ceil(altura * ESCALA);
  const ctx = canvas.getContext("2d")!;
  ctx.scale(ESCALA, ESCALA);
  return { canvas, ctx };
}

const paraBlob = (canvas: HTMLCanvasElement) => new Promise<Blob>((resolve, reject) =>
  canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Não deu para gerar a imagem."))), "image/png"));

/** Tabela do bloco: Projeto, nº, Canal, Objetivo, por campanha, por projeto, %. */
function tabelaDoBloco(b: BlocoExibido, faixa: string | null): HTMLCanvasElement {
  const c = COLS;
  const topo = faixa ? ALTURA_FAIXA : 0;
  const altura = topo + ALTURA_CAB + b.exibidas.length * ALTURA_LINHA + ALTURA_LINHA;
  const { canvas, ctx } = novaTela(LARGURA_TABELA, altura);
  const x = {
    projeto: 0, numero: c.projeto, canal: c.projeto + c.numero, objetivo: c.projeto + c.numero + c.canal,
    campanha: c.projeto + c.numero + c.canal + c.objetivo,
  };
  const xProjeto = x.campanha + c.campanha;
  const xPct = xProjeto + c.projetoValor;
  const larguraEsq = x.campanha;

  if (faixa) {
    ctx.fillStyle = LARANJA;
    ctx.fillRect(0, 0, LARGURA_TABELA, ALTURA_FAIXA);
    texto(ctx, faixa, 0, 0, LARGURA_TABELA, ALTURA_FAIXA, { tamanho: 12, negrito: true, cor: BRANCO, alinhar: "left" });
  }

  const cab: [string, number, number][] = [
    ["Projeto", x.projeto, c.projeto], ["Canal", x.numero, c.numero + c.canal], ["Objetivo", x.objetivo, c.objetivo],
    ["Investimento por campanha", x.campanha, c.campanha], ["Investimento por projeto", xProjeto, c.projetoValor],
    ["% da verba", xPct, c.pct],
  ];
  for (const [t, cx, w] of cab) {
    celula(ctx, cx, topo, w, ALTURA_CAB, TINTA, "#3a3c41");
    texto(ctx, t, cx, topo, w, ALTURA_CAB, { tamanho: 10.5, negrito: true, cor: BRANCO });
  }

  let y = topo + ALTURA_CAB;
  for (const e of b.exibidas) {
    const l = e.linha;
    if (e.projetoSpan) {
      const h = e.projetoSpan * ALTURA_LINHA;
      celula(ctx, x.projeto, y, c.projeto, h, CINZA);
      texto(ctx, l.projeto || "Sem projeto", x.projeto, y, c.projeto, h, { tamanho: 11, negrito: true });
      celula(ctx, xProjeto, y, c.projetoValor, h, BRANCO);
      texto(ctx, moedaCurta(e.projetoValor), xProjeto, y, c.projetoValor, h, { tamanho: 11.5, negrito: true });
      celula(ctx, xPct, y, c.pct, h, BRANCO);
      texto(ctx, formatarPct(e.projetoPct), xPct, y, c.pct, h, { tamanho: 11 });
    }
    celula(ctx, x.numero, y, c.numero, ALTURA_LINHA, BRANCO);
    const r = 9;
    ctx.fillStyle = LARANJA;
    ctx.beginPath();
    ctx.roundRect(x.numero + c.numero / 2 - r, y + ALTURA_LINHA / 2 - r, r * 2, r * 2, 4);
    ctx.fill();
    texto(ctx, String(e.numero), x.numero, y, c.numero, ALTURA_LINHA, { tamanho: 10, negrito: true, cor: BRANCO });
    celula(ctx, x.canal, y, c.canal, ALTURA_LINHA, BRANCO);
    texto(ctx, l.plataforma.replace(/ Ads$/, ""), x.canal, y, c.canal, ALTURA_LINHA, { tamanho: 11, alinhar: "left" });
    if (e.objetivoSpan) {
      const h = e.objetivoSpan * ALTURA_LINHA;
      celula(ctx, x.objetivo, y, c.objetivo, h, CINZA);
      texto(ctx, l.descricao || "—", x.objetivo, y, c.objetivo, h, { tamanho: 11 });
    }
    celula(ctx, x.campanha, y, c.campanha, ALTURA_LINHA, BRANCO);
    texto(ctx, moedaCurta(l.valor), x.campanha, y, c.campanha, ALTURA_LINHA, { tamanho: 11.5 });
    y += ALTURA_LINHA;
  }

  ctx.fillStyle = LARANJA;
  ctx.fillRect(0, y, LARGURA_TABELA, ALTURA_LINHA);
  texto(ctx, "Investimento total", 0, y, larguraEsq, ALTURA_LINHA, { tamanho: 11.5, negrito: true, cor: BRANCO, alinhar: "right" });
  texto(ctx, moedaCurta(b.total.valor), x.campanha, y, c.campanha, ALTURA_LINHA, { tamanho: 11.5, negrito: true, cor: BRANCO });
  texto(ctx, moedaCurta(b.total.valor), xProjeto, y, c.projetoValor, ALTURA_LINHA, { tamanho: 11.5, negrito: true, cor: BRANCO });
  texto(ctx, "100%", xPct, y, c.pct, ALTURA_LINHA, { tamanho: 11, negrito: true, cor: BRANCO });
  return canvas;
}

/** Resumo do bloco por canal: Canal | Investimento, com total. */
function resumoDoBloco(b: BlocoExibido, faixa: string | null): HTMLCanvasElement {
  const topo = faixa ? ALTURA_FAIXA : 0;
  const w1 = 170;
  const w2 = LARGURA_RESUMO - w1;
  const altura = topo + ALTURA_CAB + (b.canais.length + 1) * ALTURA_LINHA;
  const { canvas, ctx } = novaTela(LARGURA_RESUMO, altura);
  if (faixa) {
    ctx.fillStyle = LARANJA;
    ctx.fillRect(0, 0, LARGURA_RESUMO, ALTURA_FAIXA);
    texto(ctx, faixa, 0, 0, LARGURA_RESUMO, ALTURA_FAIXA, { tamanho: 12, negrito: true, cor: BRANCO, alinhar: "left" });
  }
  celula(ctx, 0, topo, w1, ALTURA_CAB, TINTA, "#3a3c41");
  texto(ctx, "Canal", 0, topo, w1, ALTURA_CAB, { tamanho: 10.5, negrito: true, cor: BRANCO, alinhar: "left" });
  celula(ctx, w1, topo, w2, ALTURA_CAB, TINTA, "#3a3c41");
  texto(ctx, "Investimento", w1, topo, w2, ALTURA_CAB, { tamanho: 10.5, negrito: true, cor: BRANCO, alinhar: "right" });
  let y = topo + ALTURA_CAB;
  b.canais.forEach((c, i) => {
    const fundo = i % 2 ? CINZA : BRANCO;
    celula(ctx, 0, y, w1, ALTURA_LINHA, fundo);
    ctx.fillStyle = LARANJA;
    ctx.fillRect(0, y, 4, ALTURA_LINHA);
    texto(ctx, c.canal, 0, y, w1, ALTURA_LINHA, { tamanho: 11.5, alinhar: "left" });
    celula(ctx, w1, y, w2, ALTURA_LINHA, fundo);
    texto(ctx, moedaCurta(c.valor), w1, y, w2, ALTURA_LINHA, { tamanho: 11.5, alinhar: "right" });
    y += ALTURA_LINHA;
  });
  ctx.fillStyle = LARANJA;
  ctx.fillRect(0, y, LARGURA_RESUMO, ALTURA_LINHA);
  texto(ctx, "Total", 0, y, w1, ALTURA_LINHA, { tamanho: 11.5, negrito: true, cor: BRANCO, alinhar: "left" });
  texto(ctx, moedaCurta(b.total.valor), w1, y, w2, ALTURA_LINHA, { tamanho: 11.5, negrito: true, cor: BRANCO, alinhar: "right" });
  return canvas;
}

const limparNome = (t: string) => t.replace(/[\\/:*?"<>|]+/g, "-").replace(/\s+/g, " ").trim();

export async function gerarTabelasOrcamento(d: { mesReferencia: string; blocos: BlocoExibido[]; cliente?: string })
  : Promise<TabelaImagem[]> {
  await carregarFontes().catch(() => undefined); // sem a fonte, usa Arial
  const comNomes = d.blocos.length > 1 || d.blocos.some((b) => b.nome !== "Geral");
  const base = limparNome(`Orcamento ${d.cliente ?? ""} ${formatarMes(d.mesReferencia).replace("/", " ")}`);
  const saida: TabelaImagem[] = [];
  for (const b of d.blocos) {
    const faixa = comNomes ? b.nome : null;
    const sufixo = comNomes ? ` - ${limparNome(b.nome)}` : "";
    saida.push({
      rotulo: comNomes ? `${b.nome} · tabela` : "Tabela",
      arquivo: `${base}${sufixo} - tabela.png`,
      blob: await paraBlob(tabelaDoBloco(b, faixa)),
    });
    saida.push({
      rotulo: comNomes ? `${b.nome} · por canal` : "Por canal",
      arquivo: `${base}${sufixo} - por canal.png`,
      blob: await paraBlob(resumoDoBloco(b, faixa)),
    });
  }
  return saida;
}
