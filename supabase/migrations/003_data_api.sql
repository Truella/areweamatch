begin;
-- Only the Next.js API may supply a verified creator ID or a calculated score.
create or replace function public.quiz_api(action text, payload jsonb)
returns jsonb language plpgsql security invoker set search_path = pg_catalog, public
as $$
declare
  target uuid := (payload->>'id')::uuid;
  creator text := payload->>'uid';
  result jsonb;
begin
  case action
    when 'dashboard' then
      return jsonb_build_object(
        'profile', (select to_jsonb(p) - 'id' from public.profiles p where p.id = creator),
        'quizzes', coalesce((select jsonb_agg(q order by q.created desc)
          from public.quizzes q where q.owner_id = creator), '[]'::jsonb),
        'responses', coalesce((select jsonb_agg(r order by r.created desc)
          from public.responses r join public.quizzes q on q.id = r.quiz
          where q.owner_id = creator), '[]'::jsonb));
    when 'profile' then
      insert into public.profiles(id,name,bio,photo)
        values(creator,payload->>'name',payload->>'bio',payload->>'photo')
        on conflict(id) do update set name=excluded.name,bio=excluded.bio,photo=excluded.photo;
    when 'create' then
      insert into public.quizzes(id,owner_id,spec) values(target,creator,payload->'spec');
    when 'edit' then
      update public.quizzes set spec=payload->'spec',revision=revision+1
        where id=target and owner_id=creator;
    when 'toggle' then
      update public.quizzes set active=not active where id=target and owner_id=creator;
    when 'delete' then
      delete from public.quizzes where id=target and owner_id=creator;
    when 'removeResponse' then
      delete from public.responses r using public.quizzes q
        where r.id=target and q.id=r.quiz and q.owner_id=creator;
    when 'report' then
      insert into public.reports(id,quiz,reason) values(gen_random_uuid(),target,payload->>'reason');
    when 'open','score' then
      if action='open' then
        update public.quizzes set views=views+1 where id=target and active;
      end if;
      select jsonb_build_object('spec',q.spec,'revision',q.revision,
        'name',p.name,'bio',p.bio,'photo',p.photo) into result
        from public.quizzes q join public.profiles p on p.id=q.owner_id
        where q.id=target and q.active;
      return result;
    when 'answer' then
      insert into public.responses(id,quiz,nickname,answers,snapshot,score,matched)
        select (payload->>'receipt')::uuid,id,payload->>'nickname',payload->'answers',
          spec,(payload->>'score')::integer,(payload->>'matched')::boolean
        from public.quizzes where id=target and active and revision=(payload->>'revision')::integer
        for share;
    when 'withdraw' then
      delete from public.responses where id=target;
    when 'contact' then
      update public.responses set contact=payload->>'contact'
        where id=target and matched and contact is null;
    when 'classicCreate','classicRead','classicJoin' then
      delete from public.classic where created < now()-interval '7 days';
      if action='classicCreate' then
        insert into public.classic(id,a) values(target,payload->'answers');
      elsif action='classicJoin' then
        update public.classic set b=payload->'answers' where id=target and b is null;
        if not found then return null; end if;
      end if;
      select case when b is null then '{"waiting":true}'::jsonb
        else jsonb_build_object('a',a,'b',b) end into result from public.classic where id=target;
      return result;
    else raise exception 'Unknown quiz operation';
  end case;
  return to_jsonb(found);
end;
$$;
revoke execute on function public.quiz_api(text,jsonb) from public,anon,authenticated;
grant execute on function public.quiz_api(text,jsonb) to service_role;
grant select,insert,update,delete on public.profiles,public.quizzes,public.responses,public.reports,public.classic to service_role;
notify pgrst, 'reload schema';
commit;
