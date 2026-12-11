-- LoreKeeper schema for Amplify PostgreSQL Data (Gen 3 backend).
-- Applied by `aws amplifygen3 deploy` (and `local migration apply` locally).
-- Tables live in `public`; every table gets grants, row level security and
-- owner policies. Demo rows (is_demo = true, owner null) are world-readable
-- so the judge demo works without sign-in; private projects are owner-only.

create table public.story_projects (
  id text primary key,
  title text not null,
  genre text not null default '',
  world_rules text not null default '',
  is_demo boolean not null default false,
  owner text references auth."user"(id),
  created_at timestamptz not null default now()
);

create table public.chapters (
  id text primary key,
  project_id text not null references public.story_projects(id) on delete cascade,
  chapter_number integer not null,
  title text not null default '',
  raw_text text not null default '',
  summary text not null default '',
  timeline_marker text not null default '',
  created_at timestamptz not null default now(),
  unique (project_id, chapter_number)
);

create table public.story_entities (
  id text primary key,
  project_id text not null references public.story_projects(id) on delete cascade,
  name text not null,
  entity_type text not null check (entity_type in ('CHARACTER', 'ITEM', 'LOCATION', 'SECRET')),
  canonical_state text not null default '{}',
  created_at timestamptz not null default now()
);

create table public.entity_state_logs (
  id text primary key,
  entity_id text not null references public.story_entities(id) on delete cascade,
  chapter_id text not null references public.chapters(id) on delete cascade,
  chapter_number integer not null,
  state_change text not null,
  evidence_quote text not null default '',
  created_at timestamptz not null default now()
);

create table public.consistency_alerts (
  id text primary key,
  project_id text not null references public.story_projects(id) on delete cascade,
  chapter_id text not null references public.chapters(id) on delete cascade,
  entity_id text not null references public.story_entities(id) on delete cascade,
  conflict_type text not null check (conflict_type in ('ITEM_OWNERSHIP', 'PHYSICAL_STATE', 'SECRET_LEAK', 'TIMELINE')),
  new_text_quote text not null,
  past_evidence_quote text not null,
  past_chapter_number integer not null,
  ai_suggestion text not null default '',
  status text not null default 'UNRESOLVED' check (status in ('UNRESOLVED', 'FIXED', 'INTENTIONAL_TWIST')),
  created_at timestamptz not null default now()
);

create index chapters_project_idx on public.chapters (project_id, chapter_number);
create index story_entities_project_idx on public.story_entities (project_id);
create index entity_state_logs_entity_idx on public.entity_state_logs (entity_id, chapter_number);
create index consistency_alerts_project_idx on public.consistency_alerts (project_id, status);

-- Grants + row level security + policies.
-- The publishable key reaches every browser, so these policies are the
-- access control: demo projects are readable by anyone; everything else is
-- readable/writable only by its owner.

alter table public.story_projects enable row level security;
alter table public.chapters enable row level security;
alter table public.story_entities enable row level security;
alter table public.entity_state_logs enable row level security;
alter table public.consistency_alerts enable row level security;

grant select, insert, update, delete on public.story_projects to authenticated;
grant select, insert, update, delete on public.chapters to authenticated;
grant select, insert, update, delete on public.story_entities to authenticated;
grant select, insert, update, delete on public.entity_state_logs to authenticated;
grant select, insert, update, delete on public.consistency_alerts to authenticated;
grant select on public.story_projects to anon;
grant select on public.chapters to anon;
grant select on public.story_entities to anon;
grant select on public.entity_state_logs to anon;
grant select on public.consistency_alerts to anon;

create policy story_projects_read on public.story_projects
  for select using (is_demo or owner = (select auth.uid()));
create policy story_projects_write on public.story_projects
  for insert with check (owner = (select auth.uid()));
create policy story_projects_update on public.story_projects
  for update using (owner = (select auth.uid()))
  with check (owner = (select auth.uid()));
create policy story_projects_delete on public.story_projects
  for delete using (owner = (select auth.uid()));

create policy chapters_read on public.chapters
  for select using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and (p.is_demo or p.owner = (select auth.uid()))
  ));
create policy chapters_write on public.chapters
  for all using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  )) with check (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  ));

create policy story_entities_read on public.story_entities
  for select using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and (p.is_demo or p.owner = (select auth.uid()))
  ));
create policy story_entities_write on public.story_entities
  for all using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  )) with check (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  ));

create policy entity_state_logs_read on public.entity_state_logs
  for select using (exists (
    select 1 from public.story_entities e
    join public.story_projects p on p.id = e.project_id
    where e.id = entity_id and (p.is_demo or p.owner = (select auth.uid()))
  ));
create policy entity_state_logs_write on public.entity_state_logs
  for all using (exists (
    select 1 from public.story_entities e
    join public.story_projects p on p.id = e.project_id
    where e.id = entity_id and p.owner = (select auth.uid())
  )) with check (exists (
    select 1 from public.story_entities e
    join public.story_projects p on p.id = e.project_id
    where e.id = entity_id and p.owner = (select auth.uid())
  ));

create policy consistency_alerts_read on public.consistency_alerts
  for select using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and (p.is_demo or p.owner = (select auth.uid()))
  ));
create policy consistency_alerts_write on public.consistency_alerts
  for all using (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  )) with check (exists (
    select 1 from public.story_projects p
    where p.id = project_id and p.owner = (select auth.uid())
  ));
