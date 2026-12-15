-- Run once as migration owner. Set the application role password separately.
begin;
create role labs_roast_app login noinherit nosuperuser nocreatedb nocreaterole nobypassrls;
create schema labs_roast;
revoke all on schema labs_roast from public;
grant usage on schema labs_roast to labs_roast_app;
create table labs_roast.workspaces (
 workspace text primary key check(length(workspace)=64),
 version uuid not null,
 state jsonb not null,
 saved_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '30 days'
);
create index on labs_roast.workspaces(expires_at);

alter table labs_roast.workspaces enable row level security;
create policy isolate_workspace on labs_roast.workspaces for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.workspaces to labs_roast_app;
create table labs_roast.rate_limits (
 bucket text primary key, hits integer not null default 1, created_at timestamptz not null default now()
);
alter table labs_roast.rate_limits enable row level security;
create policy throttle on labs_roast.rate_limits for all to labs_roast_app using(true) with check(true);
grant select,insert,update on labs_roast.rate_limits to labs_roast_app;

create table labs_roast.beans (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.beans enable row level security;
create policy isolate_workspace on labs_roast.beans for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.beans to labs_roast_app;

create table labs_roast.variants (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.variants enable row level security;
create policy isolate_workspace on labs_roast.variants for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.variants to labs_roast_app;

create table labs_roast.carts (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.carts enable row level security;
create policy isolate_workspace on labs_roast.carts for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.carts to labs_roast_app;

create table labs_roast.orders (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.orders enable row level security;
create policy isolate_workspace on labs_roast.orders for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.orders to labs_roast_app;

create table labs_roast.recipes (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.recipes enable row level security;
create policy isolate_workspace on labs_roast.recipes for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.recipes to labs_roast_app;

create table labs_roast.brew_sessions (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.brew_sessions enable row level security;
create policy isolate_workspace on labs_roast.brew_sessions for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.brew_sessions to labs_roast_app;

create table labs_roast.tasting_notes (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.tasting_notes enable row level security;
create policy isolate_workspace on labs_roast.tasting_notes for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.tasting_notes to labs_roast_app;

create table labs_roast.stock (
 workspace text not null references labs_roast.workspaces(workspace) on delete cascade,
 ordinal integer not null check(ordinal between 1 and 2500),
 payload jsonb not null,
 primary key(workspace,ordinal)
);

alter table labs_roast.stock enable row level security;
create policy isolate_workspace on labs_roast.stock for all to labs_roast_app
 using (workspace = nullif(current_setting('labs.owner',true),''))
 with check (workspace = nullif(current_setting('labs.owner',true),''));
grant select,insert,update,delete on labs_roast.stock to labs_roast_app;
commit;
