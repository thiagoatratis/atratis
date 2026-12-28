import { useState, type FormEvent } from "react";
import { useAuth } from "../lib/auth";
import { definirSenha, SENHA_MINIMA } from "../lib/senha";
import { Botao, Campo, useAviso } from "../components/ui";

/** Tela aberta pelo link "Criar senha nova" do e-mail. A pessoa já está logada. */
export function NovaSenha() {
  const { perfil, encerrarCriacaoDeSenha } = useAuth();
  const avisar = useAviso();
  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  async function salvar(e: FormEvent) {
    e.preventDefault();
    setErro(null);
    setSalvando(true);
    const r = await definirSenha(senha, senha2);
    setSalvando(false);
    if (!r.ok) return setErro(r.erro);
    avisar("Senha criada. Da próxima vez, entre com seu e-mail e essa senha.");
    encerrarCriacaoDeSenha();
  }

  return (
    <div className="entrar">
      <div className="entrar-arte" aria-hidden>
        <img src="/logo-mark.svg" alt="" />
      </div>
      <div className="entrar-painel">
        <img className="entrar-logo" src="/logo-atratis.png" alt="Atratis Digital" />
        <form onSubmit={salvar} noValidate>
          <h1>Crie sua senha</h1>
          <p className="entrar-texto">
            Você já está dentro como <strong>{perfil?.email}</strong>. Com a senha, nas próximas vezes você entra
            direto, sem esperar e-mail.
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
          <Botao type="submit" variante="primario" carregando={salvando} disabled={!senha} className="largura-total">
            Salvar senha e entrar
          </Botao>
          <button type="button" className="link-discreto" onClick={encerrarCriacaoDeSenha}>
            Agora não, só entrar
          </button>
        </form>
      </div>
    </div>
  );
}
