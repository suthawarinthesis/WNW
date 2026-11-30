-- ============================================================================
-- สามเณรอาร์ (Samanera R AI) — Daily Unique News Cache Table (With Cover Image)
-- Run once in Supabase SQL Editor (Project: pcapjltgscofrgfcvdkm)
-- ============================================================================

create table if not exists public.samanera_r_daily_news (
  news_date date primary key,
  edition text not null,
  cat_th text not null,
  cat_en text not null,
  angle_th text not null default 'สรุปเด่นโดยสามเณรอาร์',
  angle_en text not null default 'Curated by Samanera R',
  title_th text not null,
  title_en text not null,
  summary_th text not null,
  summary_en text not null,
  paragraphs_th jsonb not null default '[]'::jsonb,
  paragraphs_en jsonb not null default '[]'::jsonb,
  quote text not null default '',
  image_url text not null default '',
  cta_label_th text not null default 'เปิดศูนย์ข่าวสาร',
  cta_label_en text not null default 'Open News Hub',
  cta_href text not null default 'news/index.html',
  model_used text not null default 'gemini-4-hydrogen',
  created_at timestamptz not null default now()
);

-- Safe upgrade if table already existed without image_url
alter table public.samanera_r_daily_news
  add column if not exists image_url text not null default '';

alter table public.samanera_r_daily_news enable row level security;

drop policy if exists "Public can read daily AI news" on public.samanera_r_daily_news;
create policy "Public can read daily AI news"
  on public.samanera_r_daily_news
  for select
  using (true);

drop policy if exists "Admins can manage daily AI news" on public.samanera_r_daily_news;
create policy "Admins can manage daily AI news"
  on public.samanera_r_daily_news
  for all
  using (public.is_site_admin())
  with check (public.is_site_admin());
