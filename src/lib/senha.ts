import type { Session } from "@supabase/supabase-js";
import { supabase } from "./supabase";

/** Domínio dos e-mails da equipe: quem entra com ele vê a senha direto na tela de entrada. */
export const DOMINIO_EQUIPE = "@atratis.com.br";

export function ehEmailDaEquipe(email: string): boolean {
  return email.trim().toLowerCase().endsWith(DOMINIO_EQUIPE);
}

export const SENHA_MINIMA = 10;

/**
 * Como a sessão atual começou, lido do token ("amr"): "password", "otp",
 * "magiclink", "oauth", "recovery"... Fica o mesmo quando o token é renovado.
 */
export function comoEntrou(session: Session | null): string | null {
  if (!session) return null;
  try {
    const parte = session.access_token.split(".")[1];
    const json = JSON.parse(atob(parte.replace(/-/g, "+").replace(/_/g, "/"))) as { amr?: { method?: string }[] };
    const metodos = json.amr ?? [];
    return metodos.length ? metodos[metodos.length - 1].method ?? null : null;
  } catch {
    return null;
  }
}

/** true quando a pessoa já criou senha por este portal (marca gravada junto com a senha). */
export function jaTemSenha(session: Session | null): boolean {
  return Boolean(session?.user.user_metadata?.tem_senha);
}

export type ResultadoSenha = { ok: true } | { ok: false; erro: string; reautenticar?: boolean };

/** Confere e grava a senha da pessoa logada. */
export async function definirSenha(senha: string, repetida: string): Promise<ResultadoSenha> {
  if (senha.length < SENHA_MINIMA) return { ok: false, erro: `Use pelo menos ${SENHA_MINIMA} caracteres.` };
  if (senha !== repetida) return { ok: false, erro: "As duas senhas não são iguais." };
  const { error } = await supabase.auth.updateUser({ password: senha, data: { tem_senha: true } });
  if (!error) return { ok: true };
  if (/reauth|recent/i.test(error.message)) {
    return {
      ok: false,
      reautenticar: true,
      erro: "Por segurança, a senha só pode ser criada logo depois de entrar. Mande o link por e-mail e crie a senha por ele.",
    };
  }
  if (/same|different/i.test(error.message)) return { ok: false, erro: "Essa já é a sua senha atual. Escolha outra." };
  if (/weak|pwned|leaked|characters/i.test(error.message)) {
    return { ok: false, erro: "Senha fraca demais. Misture letras, números e símbolos." };
  }
  return { ok: false, erro: error.message };
}

/**
 * Manda o e-mail "Criar senha nova". O link abre o portal já logado e
 * mostra a tela de criar senha. Resposta igual para e-mail cadastrado ou não.
 */
export async function pedirLinkDeSenha(email: string): Promise<string | null> {
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/`,
  });
  if (error && /rate|limit|seconds|security purposes/i.test(error.message)) {
    return "Muitos pedidos em pouco tempo. Aguarde um minuto e tente de novo.";
  }
  if (error) return `Não foi possível mandar o e-mail agora: ${error.message}`;
  return null;
}
