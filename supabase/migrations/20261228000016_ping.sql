-- Consulta mínima para o fluxo do GitHub "Manter Supabase ativo".
-- Antes ele lia uma tabela sem permissão (resposta 401) e o projeto foi
-- pausado assim mesmo em 12/2026. Agora a chave pública chama esta função,
-- que só devolve a hora do banco: resposta 200, sem ler nenhum dado.
create or replace function public.ping()
returns timestamptz
language sql
stable
security invoker
set search_path = ''
as $$ select now() $$;

revoke all on function public.ping() from public;
grant execute on function public.ping() to anon, authenticated;
