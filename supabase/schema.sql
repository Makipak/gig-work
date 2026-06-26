-- ============================================================================
-- GigWork App — Database Schema untuk Supabase (Postgres + PostGIS)
-- Jalankan file ini di Supabase Dashboard > SQL Editor, urut dari atas ke bawah.
-- ============================================================================

create extension if not exists postgis;

-- ============================================================================
-- 1. TABLES
-- ============================================================================

-- Profil publik — bisa dilihat semua user (dipakai untuk review applicant, rating, dst)
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  avatar_url text,
  rating_avg numeric(3,2) not null default 0.00,
  rating_count int not null default 0,
  is_suspended boolean not null default false,
  suspended_until timestamptz,
  created_at timestamptz not null default now()
);

-- Data private — HANYA bisa dibaca oleh pemiliknya sendiri.
-- Nomor telepon di sini murni untuk traceability/legal record, TIDAK PERNAH
-- ditampilkan ke user lain. Koordinasi poster<->worker sepenuhnya lewat in-app chat.
create table profile_private (
  profile_id uuid primary key references profiles(id) on delete cascade,
  phone text not null
);

create table tasks (
  id uuid primary key default gen_random_uuid(),
  poster_id uuid not null references profiles(id),
  title text not null,
  description text,
  price int not null check (price >= 2000),
  category text,
  location geography(point, 4326),
  status text not null default 'open'
    check (status in ('open','full','in_progress','completed','confirmed','cancelled')),
  slots_needed int not null default 1 check (slots_needed >= 1),
  slots_filled int not null default 0,
  scheduled_at timestamptz,
  created_at timestamptz not null default now()
);

create index idx_tasks_location on tasks using gist (location);
create index idx_tasks_status on tasks (status);

-- Application/claim dari worker ke sebuah task.
-- poster_id didenormalisasi dari tasks.poster_id (diisi otomatis lewat trigger di bawah)
-- supaya filter Supabase Realtime channel bisa langsung pakai equality match,
-- tanpa perlu join (postgres_changes filter cuma support kolom langsung).
create table task_claims (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  worker_id uuid not null references profiles(id),
  poster_id uuid references profiles(id), -- diisi via trigger, jangan diisi manual dari client
  status text not null default 'pending'
    check (status in ('pending','accepted','rejected','cancelled')),
  claimed_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (task_id, worker_id) -- satu worker cuma bisa apply 1x ke task yang sama
);

create index idx_task_claims_task_id on task_claims (task_id);
create index idx_task_claims_worker_id on task_claims (worker_id);
create index idx_task_claims_poster_id on task_claims (poster_id);

create table reviews (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  reviewer_id uuid not null references profiles(id),
  reviewee_id uuid not null references profiles(id),
  rating smallint not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now(),
  -- satu pihak cuma bisa review SATU KALI per lawan di task yang sama (bukan
  -- per task) — penting buat task dengan slots_needed > 1, poster harus bisa
  -- rating setiap worker yang diterima, bukan cuma satu lalu kehabisan slot.
  unique (task_id, reviewer_id, reviewee_id)
);

-- Chat in-app, scoped per task (room = task_id), bukan general direct message.
create table messages (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references tasks(id) on delete cascade,
  sender_id uuid not null references profiles(id),
  content text not null,
  created_at timestamptz not null default now(),
  read_at timestamptz -- opsional, buat read receipt kalau waktu masih ada
);

create index idx_messages_task_id on messages (task_id, created_at);

-- ============================================================================
-- 2. TRIGGERS
-- ============================================================================

-- Auto-isi poster_id di task_claims dari tasks.poster_id saat insert
create or replace function set_poster_id_on_claim()
returns trigger as $$
begin
  select poster_id into new.poster_id from tasks where id = new.task_id;
  return new;
end;
$$ language plpgsql security definer;

create trigger trg_before_claim_insert
before insert on task_claims
for each row execute function set_poster_id_on_claim();


-- Saat application di-accept: tambah slots_filled, kalau penuh ubah task jadi
-- 'full' dan auto-reject sisa applicant yang masih 'pending'.
create or replace function handle_application_acceptance()
returns trigger as $$
begin
  if new.status = 'accepted' and (old.status is distinct from 'accepted') then
    update tasks
    set slots_filled = slots_filled + 1
    where id = new.task_id;

    update tasks
    set status = 'full'
    where id = new.task_id
      and slots_filled >= slots_needed
      and status = 'open';

    update task_claims
    set status = 'rejected'
    where task_id = new.task_id
      and status = 'pending'
      and id <> new.id
      and (select status from tasks where id = new.task_id) = 'full';
  end if;
  return new;
end;
$$ language plpgsql security definer;

create trigger trg_after_application_status_change
after update on task_claims
for each row execute function handle_application_acceptance();


-- Hitung ulang rating_avg setiap ada review baru, auto-suspend kalau di bawah
-- threshold (minimal 3 review dulu, biar nggak kena suspend dari 1 review jelek)
create or replace function update_rating_and_check_suspension()
returns trigger as $$
declare
  avg_rating numeric;
  total_count int;
begin
  select avg(rating), count(*) into avg_rating, total_count
  from reviews where reviewee_id = new.reviewee_id;

  update profiles
  set rating_avg = avg_rating, rating_count = total_count
  where id = new.reviewee_id;

  if total_count >= 3 and avg_rating < 2.5 then
    update profiles
    set is_suspended = true,
        suspended_until = now() + interval '3 days'
    where id = new.reviewee_id;
  end if;

  return new;
end;
$$ language plpgsql security definer;

create trigger trg_after_review_insert
after insert on reviews
for each row execute function update_rating_and_check_suspension();

-- ============================================================================
-- 3. RPC FUNCTIONS
-- ============================================================================

-- Cari task open dalam radius tertentu dari posisi user, diurutkan dari yang terdekat.
-- Dipanggil dari client lewat supabase.rpc('nearby_tasks', {...}), BUKAN raw SQL.
create or replace function nearby_tasks(user_lat double precision, user_lng double precision, radius_meters int default 5000)
returns table (
  id uuid,
  title text,
  price int,
  category text,
  slots_needed int,
  slots_filled int,
  distance_meters double precision
) as $$
  select
    t.id, t.title, t.price, t.category, t.slots_needed, t.slots_filled,
    ST_Distance(t.location, ST_MakePoint(user_lng, user_lat)::geography) as distance_meters
  from tasks t
  where t.status = 'open'
    and ST_DWithin(t.location, ST_MakePoint(user_lng, user_lat)::geography, radius_meters)
  order by distance_meters asc;
$$ language sql stable;

-- ============================================================================
-- 4. ROW LEVEL SECURITY
-- ============================================================================

alter table profiles enable row level security;
alter table profile_private enable row level security;
alter table tasks enable row level security;
alter table task_claims enable row level security;
alter table reviews enable row level security;
alter table messages enable row level security;

-- profiles: publik readable (perlu buat lihat profile applicant), tapi cuma
-- pemilik yang bisa update profilnya sendiri
create policy "profiles are publicly readable"
  on profiles for select using (true);

create policy "user can update own profile"
  on profiles for update using (auth.uid() = id);

create policy "user can insert own profile on signup"
  on profiles for insert with check (auth.uid() = id);

-- profile_private: HANYA pemilik yang bisa baca nomor teleponnya sendiri.
-- Tidak ada policy select untuk user lain sama sekali — by design.
create policy "user can view own phone"
  on profile_private for select using (auth.uid() = profile_id);

create policy "user can insert own phone on signup"
  on profile_private for insert with check (auth.uid() = profile_id);

-- tasks: publik readable (buat fitur explore/browse), cuma poster yang bisa insert/update task miliknya
create policy "tasks are publicly readable"
  on tasks for select using (true);

create policy "poster can create task"
  on tasks for insert with check (auth.uid() = poster_id);

create policy "poster can update own task"
  on tasks for update using (auth.uid() = poster_id);

-- task_claims: worker insert atas namanya sendiri; worker & poster terkait bisa lihat;
-- cuma poster yang bisa update status (accept/reject)
create policy "worker can apply to task"
  on task_claims for insert with check (auth.uid() = worker_id);

create policy "involved parties can view application"
  on task_claims for select
  using (auth.uid() = worker_id or auth.uid() = poster_id);

create policy "poster can respond to application"
  on task_claims for update using (auth.uid() = poster_id);

-- reviews: publik readable (rating itu trust signal, harus transparan),
-- insert hanya oleh reviewer untuk task yang dia terlibat di dalamnya
create policy "reviews are publicly readable"
  on reviews for select using (true);

create policy "participant can leave review"
  on reviews for insert
  with check (
    auth.uid() = reviewer_id and
    exists (
      select 1 from tasks t
      left join task_claims tc on tc.task_id = t.id and tc.status = 'accepted'
      where t.id = reviews.task_id
        and (t.poster_id = auth.uid() or tc.worker_id = auth.uid())
    )
  );

-- messages: cuma poster & worker yang application-nya 'accepted' di task itu
-- yang boleh baca/kirim pesan (chat otomatis "kebuka" setelah accepted)
create policy "participants can view messages"
  on messages for select
  using (
    exists (
      select 1 from tasks t
      join task_claims tc on tc.task_id = t.id and tc.status = 'accepted'
      where t.id = messages.task_id
        and (t.poster_id = auth.uid() or tc.worker_id = auth.uid())
    )
  );

create policy "participants can send messages"
  on messages for insert
  with check (
    sender_id = auth.uid() and
    exists (
      select 1 from tasks t
      join task_claims tc on tc.task_id = t.id and tc.status = 'accepted'
      where t.id = messages.task_id
        and (t.poster_id = auth.uid() or tc.worker_id = auth.uid())
    )
  );

-- ============================================================================
-- 5. REALTIME
-- ============================================================================
-- Aktifkan replication untuk tabel yang di-subscribe lewat postgres_changes
alter publication supabase_realtime add table task_claims;
alter publication supabase_realtime add table messages;
