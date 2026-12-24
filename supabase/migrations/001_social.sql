create table if not exists profiles(
 id text primary key, name text not null, bio text not null, photo text not null);
create table if not exists quizzes(
 id uuid primary key, owner_id text references profiles(id) on delete cascade,
 spec jsonb not null, active boolean default true, revision integer default 1,
 views int default 0, created timestamptz default now());
create index if not exists by_creator on quizzes(owner_id);
create table if not exists responses(
 id uuid primary key, quiz uuid references quizzes(id) on delete cascade,
 nickname text not null, answers jsonb not null, snapshot jsonb not null,
 score int not null, matched boolean not null, contact text,
 created timestamptz default now());
create index if not exists by_quiz on responses(quiz);
create table if not exists reports(id uuid primary key,quiz uuid,reason text,created timestamptz default now());
create table if not exists classic(id uuid primary key,a jsonb,b jsonb,created timestamptz default now());
alter table profiles enable row level security;
alter table quizzes enable row level security;
alter table responses enable row level security;
alter table reports enable row level security;
alter table classic enable row level security;
