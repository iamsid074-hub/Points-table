-- ============================================================================
-- PointsTable Match Result Processor - Normalized Multi-Tenant Schema
-- PostgreSQL / Supabase Migration 0001
-- ============================================================================

create extension if not exists pgcrypto;

-- ----------------------------------------------------------------------------
-- ENUMS
-- ----------------------------------------------------------------------------
create type public.org_role as enum ('owner', 'admin', 'organizer', 'viewer');
create type public.upload_kind as enum ('slot_allocation', 'attendance', 'match_result_screenshot');
create type public.extraction_status as enum ('pending', 'extracted', 'partial', 'needs_provider', 'manual_review_required', 'failed');
create type public.match_status as enum ('draft', 'processing', 'review', 'approved', 'published');
create type public.mapping_method as enum ('exact', 'case_insensitive', 'alias', 'fuzzy_suggested', 'manual', 'unmatched');
create type public.mapping_status as enum ('auto_confirmed', 'pending_review', 'confirmed', 'rejected', 'duplicate', 'conflict');

-- ----------------------------------------------------------------------------
-- MULTI-TENANT ORGANIZATIONS & MEMBERS
-- ----------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role public.org_role not null default 'organizer',
  created_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index idx_org_members_user on public.organization_members(user_id);
create index idx_org_members_org on public.organization_members(organization_id);

-- ----------------------------------------------------------------------------
-- TOURNAMENTS & SCORING RULES
-- ----------------------------------------------------------------------------
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  slug text not null,
  name text not null,
  game_title text not null,
  region text not null default 'Global',
  season_label text,
  max_roster_size integer not null default 6 check (max_roster_size between 1 and 12),
  min_roster_size integer not null default 1 check (min_roster_size >= 1 and min_roster_size <= max_roster_size),
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, slug)
);

create index idx_tournaments_org on public.tournaments(organization_id);

create table public.scoring_rules (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  name text not null default 'Standard Competitive',
  points_per_kill numeric(6,2) not null default 1 check (points_per_kill >= 0),
  placement_points jsonb not null default '{"1":10,"2":6,"3":5,"4":4,"5":3,"6":2,"7":1,"8":1}'::jsonb,
  tiebreaker_order text[] not null default array['total_points','chicken_dinners','placement_points','total_kills','best_placement'],
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (tournament_id, name)
);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_number integer not null check (match_number >= 1),
  title text not null,
  map_name text,
  scheduled_at timestamptz,
  status public.match_status not null default 'draft',
  allocation_version integer not null default 1 check (allocation_version >= 1),
  current_step integer not null default 1 check (current_step between 1 and 5),
  published_revision integer,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tournament_id, match_number)
);

create index idx_matches_tournament on public.matches(tournament_id);

create table public.player_aliases (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  canonical_ign text not null,
  alias_ign text not null,
  normalized_alias text not null,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (tournament_id, normalized_alias)
);

-- ----------------------------------------------------------------------------
-- 1. MATCH UPLOADS (private storage metadata & SHA-256 integrity hash)
-- ----------------------------------------------------------------------------
create table public.match_uploads (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  kind public.upload_kind not null,
  original_filename text not null,
  mime_type text not null,
  file_size_bytes bigint not null check (file_size_bytes > 0),
  sha256_hash text not null,
  storage_bucket text not null default 'match-private',
  storage_path text not null unique,
  extraction_status public.extraction_status not null default 'pending',
  extraction_provider text,
  extraction_notes text,
  raw_extraction jsonb,
  uploaded_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (match_id, kind, sha256_hash)
);

create index idx_match_uploads_match on public.match_uploads(match_id, kind);
create index idx_match_uploads_tournament on public.match_uploads(tournament_id);

-- ----------------------------------------------------------------------------
-- 2. SLOT ALLOCATIONS (versioned per match)
-- ----------------------------------------------------------------------------
create table public.slot_allocations (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  upload_id uuid references public.match_uploads(id) on delete set null,
  allocation_version integer not null default 1 check (allocation_version >= 1),
  slot_number integer not null check (slot_number between 1 and 100),
  team_name text not null,
  normalized_team_name text not null,
  team_logo_url text,
  group_label text,
  is_manual_override boolean not null default false,
  validation_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (match_id, allocation_version, slot_number)
);

create index idx_slot_alloc_match on public.slot_allocations(match_id, allocation_version);
create index idx_slot_alloc_tournament on public.slot_allocations(tournament_id);

-- ----------------------------------------------------------------------------
-- 3. ATTENDANCE RECORDS (dynamic roster sizes per team/slot)
-- ----------------------------------------------------------------------------
create table public.attendance_records (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  upload_id uuid references public.match_uploads(id) on delete set null,
  slot_allocation_id uuid references public.slot_allocations(id) on delete set null,
  slot_number integer,
  player_ign text not null,
  normalized_ign text not null,
  external_player_id text,
  is_substitute boolean not null default false,
  is_manual_override boolean not null default false,
  validation_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_attendance_match on public.attendance_records(match_id);
create index idx_attendance_slot on public.attendance_records(match_id, slot_number);
create index idx_attendance_norm_ign on public.attendance_records(match_id, normalized_ign);

-- ----------------------------------------------------------------------------
-- 4. EXTRACTED RESULTS (raw OCR/vision output, preserves null vs 0)
-- ----------------------------------------------------------------------------
create table public.extracted_results (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  upload_id uuid references public.match_uploads(id) on delete set null,
  source_row_index integer not null default 0,
  ocr_player_ign text,
  normalized_ocr_ign text,
  eliminations integer check (eliminations is null or eliminations >= 0),
  squad_placement integer check (squad_placement is null or squad_placement between 1 and 100),
  damage integer check (damage is null or damage >= 0),
  assists integer check (assists is null or assists >= 0),
  survival_seconds integer check (survival_seconds is null or survival_seconds >= 0),
  confidence numeric(5,4) check (confidence is null or (confidence >= 0 and confidence <= 1)),
  raw_text text,
  metadata jsonb not null default '{}'::jsonb,
  is_unreadable boolean not null default false,
  created_at timestamptz not null default now()
);

create index idx_extracted_results_match on public.extracted_results(match_id);
create index idx_extracted_results_upload on public.extracted_results(upload_id);

-- ----------------------------------------------------------------------------
-- 5. PLAYER MATCH MAPPINGS (reconciliation identity resolution)
-- ----------------------------------------------------------------------------
create table public.player_match_mappings (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  extracted_result_id uuid not null references public.extracted_results(id) on delete cascade,
  attendance_record_id uuid references public.attendance_records(id) on delete set null,
  slot_allocation_id uuid references public.slot_allocations(id) on delete set null,
  method public.mapping_method not null default 'unmatched',
  status public.mapping_status not null default 'pending_review',
  similarity_score numeric(5,4) check (similarity_score is null or (similarity_score >= 0 and similarity_score <= 1)),
  candidates jsonb not null default '[]'::jsonb,
  resolution_note text,
  resolved_by uuid references auth.users(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (extracted_result_id)
);

create index idx_mappings_match on public.player_match_mappings(match_id, status);
create index idx_mappings_attendance on public.player_match_mappings(attendance_record_id);

-- ----------------------------------------------------------------------------
-- 6. PLAYER MATCH STATS (verified player-level stats; null != 0)
-- ----------------------------------------------------------------------------
create table public.player_match_stats (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  revision_number integer not null default 1 check (revision_number >= 1),
  slot_allocation_id uuid not null references public.slot_allocations(id) on delete restrict,
  attendance_record_id uuid references public.attendance_records(id) on delete set null,
  extracted_result_id uuid references public.extracted_results(id) on delete set null,
  player_ign text not null,
  eliminations integer check (eliminations is null or eliminations >= 0),
  damage integer check (damage is null or damage >= 0),
  assists integer check (assists is null or assists >= 0),
  survival_seconds integer check (survival_seconds is null or survival_seconds >= 0),
  was_overridden boolean not null default false,
  override_reason text,
  created_at timestamptz not null default now()
);

create index idx_player_stats_match_rev on public.player_match_stats(match_id, revision_number);
create index idx_player_stats_slot on public.player_match_stats(slot_allocation_id);

-- ----------------------------------------------------------------------------
-- 7. TEAM MATCH RESULTS (deterministic server-calculated scores)
-- ----------------------------------------------------------------------------
create table public.team_match_results (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  revision_number integer not null default 1 check (revision_number >= 1),
  slot_allocation_id uuid not null references public.slot_allocations(id) on delete restrict,
  slot_number integer not null,
  team_name text not null,
  group_label text,
  placement integer check (placement is null or placement between 1 and 100),
  placement_points numeric(8,2) not null default 0 check (placement_points >= 0),
  total_eliminations integer not null default 0 check (total_eliminations >= 0),
  finish_points numeric(8,2) not null default 0 check (finish_points >= 0),
  total_points numeric(8,2) not null default 0 check (total_points >= 0),
  rank_position integer check (rank_position is null or rank_position >= 1),
  is_chicken_dinner boolean not null default false,
  roster_count integer not null default 0 check (roster_count >= 0),
  validation_flags jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  unique (match_id, revision_number, slot_allocation_id)
);

create index idx_team_results_match_rev on public.team_match_results(match_id, revision_number);
create index idx_team_results_tournament on public.team_match_results(tournament_id);

-- ----------------------------------------------------------------------------
-- 8. MATCH APPROVALS (immutable sign-off records)
-- ----------------------------------------------------------------------------
create table public.match_approvals (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  revision_number integer not null check (revision_number >= 1),
  approved_by uuid not null references auth.users(id) on delete restrict,
  approved_by_name text not null,
  approval_note text,
  blocking_issues_count integer not null default 0 check (blocking_issues_count = 0),
  warnings_count integer not null default 0 check (warnings_count >= 0),
  scoring_rule_snapshot jsonb not null,
  checksum_sha256 text not null,
  approved_at timestamptz not null default now(),
  unique (match_id, revision_number)
);

create index idx_approvals_match on public.match_approvals(match_id);

-- ----------------------------------------------------------------------------
-- 9. MATCH REVISIONS (complete audit history)
-- ----------------------------------------------------------------------------
create table public.match_revisions (
  id uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  match_id uuid not null references public.matches(id) on delete cascade,
  revision_number integer not null check (revision_number >= 1),
  action text not null,
  summary text not null,
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null default 'System',
  payload_snapshot jsonb not null default '{}'::jsonb,
  is_immutable boolean not null default false,
  created_at timestamptz not null default now(),
  unique (match_id, revision_number, action, created_at)
);

create index idx_revisions_match on public.match_revisions(match_id, revision_number desc);

-- ----------------------------------------------------------------------------
-- OVERALL STANDINGS VIEW (security_invoker = true so RLS is enforced)
-- ----------------------------------------------------------------------------
create or replace view public.tournament_overall_standings
with (security_invoker = true) as
select
  t.id as tournament_id,
  tmr.team_name,
  count(distinct m.id) as matches_played,
  count(distinct m.id) filter (where tmr.is_chicken_dinner) as chicken_dinners,
  coalesce(sum(tmr.placement_points), 0) as placement_points,
  coalesce(sum(tmr.total_eliminations), 0) as total_kills,
  coalesce(sum(tmr.finish_points), 0) as finish_points,
  coalesce(sum(tmr.total_points), 0) as total_points,
  min(tmr.placement) as best_placement
from public.tournaments t
join public.matches m on m.tournament_id = t.id and m.status = 'published'
join public.team_match_results tmr
  on tmr.match_id = m.id
 and tmr.revision_number = m.published_revision
group by t.id, tmr.team_name;

-- ----------------------------------------------------------------------------
-- ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.tournaments enable row level security;
alter table public.scoring_rules enable row level security;
alter table public.matches enable row level security;
alter table public.player_aliases enable row level security;
alter table public.match_uploads enable row level security;
alter table public.slot_allocations enable row level security;
alter table public.attendance_records enable row level security;
alter table public.extracted_results enable row level security;
alter table public.player_match_mappings enable row level security;
alter table public.player_match_stats enable row level security;
alter table public.team_match_results enable row level security;
alter table public.match_approvals enable row level security;
alter table public.match_revisions enable row level security;

-- Helper predicates (security invoker, uses auth.uid())
create or replace function public.is_org_member(p_org_id uuid)
returns boolean
language sql
stable
security invoker
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = p_org_id
      and om.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_org_organizer(p_org_id uuid)
returns boolean
language sql
stable
security invoker
as $$
  select exists (
    select 1 from public.organization_members om
    where om.organization_id = p_org_id
      and om.user_id = (select auth.uid())
      and om.role in ('owner', 'admin', 'organizer')
  );
$$;

-- Organizations policies
create policy "orgs_select_member" on public.organizations
  for select to authenticated
  using (public.is_org_member(id));

-- Organization members policies
create policy "org_members_select_same_org" on public.organization_members
  for select to authenticated
  using (public.is_org_member(organization_id));

-- Tournaments policies
create policy "tournaments_select_member_or_public" on public.tournaments
  for select to authenticated
  using (is_public or public.is_org_member(organization_id));

create policy "tournaments_select_public_anon" on public.tournaments
  for select to anon
  using (is_public);

create policy "tournaments_insert_organizer" on public.tournaments
  for insert to authenticated
  with check (public.is_org_organizer(organization_id));

create policy "tournaments_update_organizer" on public.tournaments
  for update to authenticated
  using (public.is_org_organizer(organization_id))
  with check (public.is_org_organizer(organization_id));

-- Matches policies
create policy "matches_select_member_or_public" on public.matches
  for select to authenticated
  using (
    exists (
      select 1 from public.tournaments t
      where t.id = matches.tournament_id
        and (t.is_public or public.is_org_member(t.organization_id))
    )
  );

create policy "matches_select_public_anon" on public.matches
  for select to anon
  using (
    status = 'published' and exists (
      select 1 from public.tournaments t
      where t.id = matches.tournament_id and t.is_public
    )
  );

create policy "matches_write_organizer" on public.matches
  for all to authenticated
  using (
    exists (
      select 1 from public.tournaments t
      where t.id = matches.tournament_id
        and public.is_org_organizer(t.organization_id)
    )
  )
  with check (
    exists (
      select 1 from public.tournaments t
      where t.id = matches.tournament_id
        and public.is_org_organizer(t.organization_id)
    )
  );

-- Published team results readable publicly when tournament is public
create policy "team_results_select_public_anon" on public.team_match_results
  for select to anon
  using (
    exists (
      select 1 from public.matches m
      join public.tournaments t on t.id = m.tournament_id
      where m.id = team_match_results.match_id
        and m.status = 'published'
        and m.published_revision = team_match_results.revision_number
        and t.is_public
    )
  );

-- Macro pattern for organizer-only processor tables
do $$
declare
  tbl text;
begin
  foreach tbl in array array[
    'scoring_rules',
    'player_aliases',
    'match_uploads',
    'slot_allocations',
    'attendance_records',
    'extracted_results',
    'player_match_mappings',
    'player_match_stats',
    'team_match_results',
    'match_approvals',
    'match_revisions'
  ]
  loop
    execute format(
      'create policy %I on public.%I for select to authenticated using (
        exists (
          select 1 from public.tournaments t
          where t.id = %I.tournament_id
            and public.is_org_member(t.organization_id)
        )
      )',
      tbl || '_select_member', tbl, tbl
    );

    execute format(
      'create policy %I on public.%I for insert to authenticated with check (
        exists (
          select 1 from public.tournaments t
          where t.id = %I.tournament_id
            and public.is_org_organizer(t.organization_id)
        )
      )',
      tbl || '_insert_organizer', tbl, tbl
    );

    if tbl not in ('match_approvals', 'match_revisions') then
      execute format(
        'create policy %I on public.%I for update to authenticated using (
          exists (
            select 1 from public.tournaments t
            where t.id = %I.tournament_id
              and public.is_org_organizer(t.organization_id)
          )
        ) with check (
          exists (
            select 1 from public.tournaments t
            where t.id = %I.tournament_id
              and public.is_org_organizer(t.organization_id)
          )
        )',
        tbl || '_update_organizer', tbl, tbl
      );
    end if;
  end loop;
end $$;

-- ----------------------------------------------------------------------------
-- PRIVATE STORAGE BUCKET FOR MATCH UPLOADS
-- ----------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('match-private', 'match-private', false)
on conflict (id) do nothing;

create policy "match_private_select_member" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'match-private'
    and exists (
      select 1 from public.match_uploads mu
      join public.tournaments t on t.id = mu.tournament_id
      where mu.storage_path = storage.objects.name
        and public.is_org_member(t.organization_id)
    )
  );

create policy "match_private_insert_organizer" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'match-private'
    and (storage.foldername(name))[1] in (
      select om.organization_id::text
      from public.organization_members om
      where om.user_id = (select auth.uid())
        and om.role in ('owner', 'admin', 'organizer')
    )
  );
