import { useState, type FormEvent } from "react";
import { LuKeyRound } from "react-icons/lu";
import { useAuth } from "../lib/auth";
import { comoEntrou, definirSenha, jaTemSenha, pedirLinkDeSenha, SENHA_MINIMA } from "../lib/senha";
import { Botao, Campo, Modal, useAviso } from "./ui";

const DIAS_DISPENSADO = 7;
const chave = (id: string) => `lembrete-senha:${id}`;

function dispensadoRecente(id: string): boolean {
  try {
    const v = Number(localStorage.getItem(chave(id)) || 0);
    return Date.now() - v < DIAS_DISPENSADO * 86_400_000;
  } catch {
    return false;
  }
}

/**
 * Aviso para quem é da equipe, entrou pelo link do e-mail e ainda não tem senha:
 * cria a senha ali mesmo, para não depender do e-mail na próxima vez.
 */
export function LembreteSenha() {
  const { session, perfil } = useAuth();
  const avisar = useAviso();
  const [dispensado, setDispensado] = useState(() => (perfil ? dispensadoRecente(perfil.id) : true));
  const [aberto, setAberto] = useState(false);
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [reautenticar, setReautenticar] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const metodo = comoEntrou(session);
  const entrouSemSenha = metodo !== null && metodo !== "password" && metodo !== "oauth";
  if (!perfil || perfil.role === "cliente" || dispensado || jaTemSenha(session) || !entrouSemSenha) return null;

  function dispensar() {
    try {
      localStorage.setItem(chave(perfil!.id), String(Date.now()));
    } catch {
      /* sem armazenamento: some só nesta visita */
    }
    setDispensado(true);
  }

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    const r = await definirSenha(senha, senha2);
    setSalvando(false);
    if (!r.ok) {
      setErro(r.erro);
      setReautenticar(Boolean(r.reautenticar));
      return;
    }
    setAberto(false);
    avisar("Senha criada. Da próxima vez, entre com seu e-mail e essa senha.");
  }

  async function mandarLink() {
    setSalvando(true);
    const falha = await pedirLinkDeSenha(perfil!.email);
    setSalvando(false);
    if (falha) return setErro(falha);
    setAberto(false);
    avisar(`Mandamos o e-mail "Criar senha nova" para ${perfil!.email}.`);
  }

  return (
    <>
      <div className="aviso aviso-info lembrete-senha">
        <p>
          <LuKeyRound aria-hidden /> Cansou de esperar o e-mail para entrar? Crie uma senha e, da próxima vez, entre direto.
        </p>
        <div className="lembrete-senha-acoes">
          <Botao variante="primario" onClick={() => setAberto(true)}>Criar senha</Botao>
          <button type="button" className="link-discreto" onClick={dispensar}>Agora não</button>
        </div>
      </div>
      <Modal aberto={aberto} titulo="Criar senha" onFechar={() => setAberto(false)} largura={440}>
        <form className="formulario-modal" onSubmit={salvar} noValidate>
          <p className="suave">
            Você continua podendo entrar pelo link do e-mail. A senha é o atalho para o dia a dia.
          </p>
          <Campo
            autoFocus
            rotulo="Nova senha"
            type="password"
            autoComplete="new-password"
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            ajuda={`Pelo menos ${SENHA_MINIMA} caracteres.`}
          />
          <Campo
            rotulo="Repita a senha"
            type="password"
            autoComplete="new-password"
            value={senha2}
            onChange={(e) => setSenha2(e.target.value)}
            erro={erro}
          />
          <div className="lembrete-senha-acoes">
            {reautenticar ? (
              <Botao type="button" variante="primario" carregando={salvando} onClick={() => void mandarLink()}>
                Mandar o link por e-mail
              </Botao>
            ) : (
              <Botao type="submit" variante="primario" carregando={salvando} disabled={!senha}>Salvar senha</Botao>
            )}
            <Botao type="button" variante="fantasma" onClick={() => setAberto(false)}>Cancelar</Botao>
          </div>
        </form>
      </Modal>
    </>
  );
}
