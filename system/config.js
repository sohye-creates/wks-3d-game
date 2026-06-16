/* ============================================================================
   WKS · The Vault — leaderboard configuration
   ----------------------------------------------------------------------------
   LEAVE THIS EMPTY to keep scores LOCAL (each browser sees only its own).

   To turn on a GLOBAL leaderboard that every player shares, paste your
   Supabase project URL + anon (public) key below. Takes ~5 minutes:

     1. Create a free project at https://supabase.com
     2. In the SQL editor, run:

          create table scores (
            id bigint generated always as identity primary key,
            name text not null,
            score int  not null,
            time  int  not null,
            hints int  not null,
            created_at timestamptz default now()
          );
          alter table scores enable row level security;
          -- allow anyone to read the board and post their own score
          create policy "read"   on scores for select using (true);
          create policy "insert" on scores for insert with check (
            char_length(name) <= 12 and score between 0 and 12000
          );

     3. In Project Settings → API, copy the Project URL and the anon public key
        into the two fields below.

   That's it — the game flips from local to global with no other changes.
   The anon key is safe to ship in client code; row-level security above limits
   it to reading and inserting valid score rows only.
   ============================================================================ */
window.WKS_CONFIG = {
  supabaseUrl: 'https://fkqczajerkazkcsbhryi.supabase.co',
  supabaseKey: 'sb_publishable_P3CE9J0sgxKYcbXbSX5LCw_TfFyDPiC',
  table: 'scores',
};
