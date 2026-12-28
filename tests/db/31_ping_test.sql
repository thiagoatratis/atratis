-- Função ping (migration 016). Conecta como "authenticator".
\set ON_ERROR_STOP on
set client_min_messages = notice;

set role anon;
select tests.ok(public.ping() is not null, 'chave pública consegue chamar ping');
reset role;
