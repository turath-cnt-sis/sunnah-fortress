-- ============================================================
--  النشرة العلمية — قاعدة البيانات (Supabase / PostgreSQL)
--  نفّذ هذا الملف كاملاً في: Supabase Dashboard > SQL Editor
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists public.subscribers (
    id                 uuid primary key default gen_random_uuid(),
    email              text not null,
    email_normalized   text not null unique,
    status             text not null default 'confirmed'
                       check (status in ('confirmed', 'unsubscribed', 'pending')),
    source             text check (char_length(source) <= 60),
    unsubscribe_token  uuid not null default gen_random_uuid(),
    subscribed_at      timestamptz not null default now(),
    unsubscribed_at    timestamptz
);

create index if not exists subscribers_subscribed_at_idx
    on public.subscribers (subscribed_at desc);
create index if not exists subscribers_status_idx
    on public.subscribers (status);

-- الحماية: تفعيل RLS بدون أي سياسات عامة.
-- كل القراءة والكتابة تمرّ عبر دوال الخادم (Vercel Functions) بمفتاح service_role.
alter table public.subscribers enable row level security;

-- service_role يتجاوز RLS، وهذا المنح الصريح يضمن عمل REST حتى لو اختلفت الصلاحيات الافتراضية.
grant select, insert, update, delete on public.subscribers to service_role;

-- ------------------------------------------------------------
-- الاشتراك: يضيف مشتركاً جديداً، أو يعيد تفعيل مشترك ملغى،
-- أو يخبرنا أن البريد مشترك بالفعل. عملية ذرّية آمنة.
-- ------------------------------------------------------------
create or replace function public.subscribe_email(p_email text, p_source text default 'footer')
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_normalized text := lower(trim(p_email));
    v_row public.subscribers%rowtype;
begin
    if v_normalized is null or v_normalized = '' or char_length(v_normalized) > 254 then
        return jsonb_build_object('success', false, 'message', 'يرجى إدخال بريد إلكتروني صحيح.');
    end if;

    select * into v_row
      from public.subscribers
     where email_normalized = v_normalized
       for update;

    if found then
        if v_row.status = 'confirmed' then
            return jsonb_build_object(
                'success', true,
                'already_subscribed', true,
                'message', 'هذا البريد مشترك بالفعل في النشرة العلمية.'
            );
        end if;

        update public.subscribers
           set status = 'confirmed',
               subscribed_at = now(),
               unsubscribed_at = null,
               source = coalesce(nullif(p_source, ''), source)
         where id = v_row.id;

        return jsonb_build_object(
            'success', true,
            'already_subscribed', false,
            'reactivated', true,
            'message', 'تم تفعيل اشتراكك من جديد.'
        );
    end if;

    insert into public.subscribers (email, email_normalized, status, source)
    values (trim(p_email), v_normalized, 'confirmed', coalesce(nullif(p_source, ''), 'footer'));

    return jsonb_build_object(
        'success', true,
        'already_subscribed', false,
        'message', 'تم الاشتراك بنجاح.'
    );
end;
$$;

revoke all on function public.subscribe_email(text, text) from public, anon, authenticated;
grant execute on function public.subscribe_email(text, text) to service_role;

-- ------------------------------------------------------------
-- إلغاء الاشتراك عبر الرمز الموجود في رابط النشرة البريدية
-- ------------------------------------------------------------
create or replace function public.unsubscribe_token(p_token uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_row public.subscribers%rowtype;
begin
    select * into v_row
      from public.subscribers
     where unsubscribe_token = p_token
       for update;

    if not found then
        return jsonb_build_object('success', false, 'message', 'رابط إلغاء الاشتراك غير صالح.');
    end if;

    if v_row.status = 'unsubscribed' then
        return jsonb_build_object('success', true, 'already_unsubscribed', true, 'message', 'تم إلغاء اشتراكك مسبقاً.');
    end if;

    update public.subscribers
       set status = 'unsubscribed',
           unsubscribed_at = now()
     where id = v_row.id;

    return jsonb_build_object('success', true, 'already_unsubscribed', false, 'message', 'تم إلغاء اشتراكك بنجاح.');
end;
$$;

revoke all on function public.unsubscribe_token(uuid) from public, anon, authenticated;
grant execute on function public.unsubscribe_token(uuid) to service_role;

-- ------------------------------------------------------------
-- إحصائيات لوحة المتابعة
-- ------------------------------------------------------------
create or replace function public.newsletter_stats()
returns jsonb
language sql
security definer
set search_path = public
as $$
    select jsonb_build_object(
        'total', count(*),
        'confirmed', count(*) filter (where status = 'confirmed'),
        'unsubscribed', count(*) filter (where status = 'unsubscribed'),
        'pending', count(*) filter (where status = 'pending'),
        'last7', count(*) filter (where subscribed_at >= now() - interval '7 days'),
        'last30', count(*) filter (where subscribed_at >= now() - interval '30 days')
    )
    from public.subscribers;
$$;

revoke all on function public.newsletter_stats() from public, anon, authenticated;
grant execute on function public.newsletter_stats() to service_role;
