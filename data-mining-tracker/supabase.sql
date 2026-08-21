create table if not exists public.mining_records (
    id bigserial primary key,

    category text not null,

    location text not null,

    search_query text,

    date_mined date,

    lead_count integer default 0,

    status text default 'Pending',

    notes text,

    created_at timestamptz default now(),

    updated_at timestamptz default now()
);


-- Enable Row Level Security
alter table public.mining_records
enable row level security;


-- Remove old policy if it exists
drop policy if exists allow_all_operations
on public.mining_records;


-- Allow operations
create policy allow_all_operations

on public.mining_records

as permissive

for all

to public

using (true)

with check (true);


-- Enable Realtime
do $$
begin

    if exists (
        select 1
        from pg_publication
        where pubname = 'supabase_realtime'
    )

    and not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'mining_records'
    )

    then

        alter publication supabase_realtime
        add table public.mining_records;

    end if;

end
$$;


-- Prevent duplicate category + location
create unique index if not exists
unique_category_location
on public.mining_records (
    lower(trim(category)),
    lower(trim(location))
);