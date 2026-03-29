/*
  Migration: 021_portfolio_valuation_history_rls_policies.sql
  Purpose:
  --------
  Ensure full RLS policies exist for users to read/write only their own
  portfolio valuation history rows.
*/

begin;

alter table if exists public.portfolio_valuation_history enable row level security;

drop policy if exists "Users can view own portfolio valuation history" on public.portfolio_valuation_history;
create policy "Users can view own portfolio valuation history"
  on public.portfolio_valuation_history
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users can insert own portfolio valuation history" on public.portfolio_valuation_history;
create policy "Users can insert own portfolio valuation history"
  on public.portfolio_valuation_history
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update own portfolio valuation history" on public.portfolio_valuation_history;
create policy "Users can update own portfolio valuation history"
  on public.portfolio_valuation_history
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete own portfolio valuation history" on public.portfolio_valuation_history;
create policy "Users can delete own portfolio valuation history"
  on public.portfolio_valuation_history
  for delete
  using (auth.uid() = user_id);

commit;
