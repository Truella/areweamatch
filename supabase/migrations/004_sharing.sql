begin;
alter table public.profiles add column if not exists handle text unique;
alter table public.profiles add column if not exists alerts boolean default false;
alter table public.profiles add column if not exists last_alert_at timestamptz;
alter table public.responses add column if not exists submission uuid;
create unique index if not exists one_submission on public.responses(quiz,submission);
create unique index if not exists quiz_slug on public.quizzes((spec->>'slug'));

-- Keep the original RPC available for existing deployments during migration.
create or replace function public.sharing_api(action text,payload jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
  target uuid := (payload->>'id')::uuid;
  creator text := payload->>'uid';
  result jsonb;
begin
  case action
    when 'directory' then
      select jsonb_build_object('name',p.name,'bio',p.bio,'photo',p.photo,
        'links',coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',spec->>'title','slug',spec->>'slug') order by created desc)
        from public.quizzes where owner_id=p.id and active and spec->>'listed'='true'),'[]'::jsonb))
        into result from public.profiles p where p.handle=payload->>'handle';
      return result;
    when 'preview' then
      select jsonb_build_object('id',id,'title',spec->>'title','description',spec->>'description')
        into result from public.quizzes where active and
        (id=target or spec->>'slug'=payload->>'slug');
      return result;
    when 'profile' then
      perform public.quiz_api(action,payload);
      update public.profiles set handle=payload->>'handle', alerts=(payload->>'alerts')::boolean where id=creator;
      return 'true'::jsonb;
    when 'answer' then
      insert into public.responses(id,quiz,nickname,answers,snapshot,score,matched,submission)
        select (payload->>'receipt')::uuid,id,payload->>'nickname',payload->'answers',
          spec,(payload->>'score')::int,(payload->>'matched')::boolean,(payload->>'submission')::uuid
        from public.quizzes where id=target and active and revision=(payload->>'revision')::int
        for share
        on conflict(quiz,submission) do nothing;
      if found then
        -- Limit alerts per creator, including across different quiz links.
        if (payload->>'matched')::boolean then
          update public.profiles p set last_alert_at=now()
            from public.quizzes q where q.id=target and p.id=q.owner_id and p.alerts
            and (p.last_alert_at is null or p.last_alert_at < now()-interval '15 minutes')
            returning jsonb_build_object('notify',p.id) into result;
        end if;
        return coalesce(result,'{}'::jsonb);
      end if;
      return null;
    else raise exception 'Unknown operation';
  end case;
end;
$$;
revoke execute on function public.sharing_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.sharing_api(text,jsonb) to service_role;
notify pgrst,'reload schema';
commit;
