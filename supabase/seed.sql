-- IgniteX IoT Club Database Schema & Seed Data
-- Enables uuid generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ==========================================
-- 1. Table Definitions
-- ==========================================

-- Table: events
CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT,
    venue TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('offline', 'online')),
    tag TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('open', 'closed', 'upcoming')),
    registration_link TEXT,
    image_url TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL
);

ALTER TABLE events ADD COLUMN IF NOT EXISTS image_url TEXT;

-- Table: registrations
CREATE TABLE IF NOT EXISTS registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    roll_number TEXT NOT NULL,
    phone TEXT,
    branch TEXT,
    semester TEXT,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL,
    CONSTRAINT unique_event_registration UNIQUE (event_id, email)
);

-- Table: contact_submissions
CREATE TABLE IF NOT EXISTS contact_submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL
);

-- Table: team_members (with self-referencing parent_id for sub-teams & member portal link)
CREATE TABLE IF NOT EXISTS team_members (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    bio TEXT,
    photo_url TEXT,
    is_faculty BOOLEAN DEFAULT FALSE NOT NULL,
    order_index INTEGER DEFAULT 0 NOT NULL,
    parent_id UUID REFERENCES team_members(id) ON DELETE SET NULL,
    auth_user_id UUID UNIQUE,
    member_email TEXT UNIQUE,
    course TEXT,
    projects TEXT[],
    social_links JSONB,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL
);

-- Safe migration for existing databases
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS auth_user_id UUID UNIQUE;
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS member_email TEXT UNIQUE;
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS course TEXT;
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS projects TEXT[];
ALTER TABLE team_members ADD COLUMN IF NOT EXISTS social_links JSONB;

-- Table: event_photos (Event Gallery managed by Admin)
CREATE TABLE IF NOT EXISTS event_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    event_name TEXT,
    image_url TEXT NOT NULL,
    caption TEXT,
    taken_date TEXT,
    order_index INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMPTZ DEFAULT TIMEZONE('utc'::TEXT, NOW()) NOT NULL
);

-- ==========================================
-- 2. Row Level Security (RLS) — Zero Service-Key Setup
-- ==========================================
-- Three access tiers enforced directly by PostgreSQL:
--   1. Public visitors  : Read events & team_members; Insert registrations & contact_submissions
--   2. Club Members     : Update ONLY their own row in team_members (matched by auth_user_id or member_email)
--   3. Club Admin       : Full SELECT / INSERT / UPDATE / DELETE on all 4 tables
--
-- Change the email below if you use a different Admin email in Supabase Auth.
CREATE OR REPLACE FUNCTION public.is_ignitex_admin()
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = 'revaiotclub@gmail.com';
$$;

-- Base SQL table privileges (actual row access is strictly enforced by RLS below)
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_ignitex_admin() TO anon, authenticated;

GRANT SELECT ON TABLE events, event_photos TO anon;
REVOKE SELECT ON TABLE team_members FROM anon;
GRANT SELECT (id, name, role, bio, photo_url, is_faculty, order_index, parent_id, course, projects, social_links, created_at) ON TABLE team_members TO anon;
GRANT INSERT ON TABLE registrations TO anon;
REVOKE INSERT ON TABLE contact_submissions FROM anon;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE events, team_members, event_photos, registrations, contact_submissions TO authenticated;

ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_photos ENABLE ROW LEVEL SECURITY;

-- ---- EVENTS ----
DROP POLICY IF EXISTS "Allow public read access to events" ON events;
CREATE POLICY "Allow public read access to events"
    ON events FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow admin full access to events" ON events;
CREATE POLICY "Allow admin full access to events"
    ON events FOR ALL
    TO authenticated
    USING (public.is_ignitex_admin())
    WITH CHECK (public.is_ignitex_admin());

-- ---- TEAM MEMBERS ----
DROP POLICY IF EXISTS "Allow public read access to team_members" ON team_members;
CREATE POLICY "Allow public read access to team_members"
    ON team_members FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow admin full access to team_members" ON team_members;
CREATE POLICY "Allow admin full access to team_members"
    ON team_members FOR ALL
    TO authenticated
    USING (public.is_ignitex_admin())
    WITH CHECK (public.is_ignitex_admin());

DROP POLICY IF EXISTS "Allow member to update own profile" ON team_members;
CREATE POLICY "Allow member to update own profile"
    ON team_members FOR UPDATE
    TO authenticated
    USING (
      auth.uid() = auth_user_id
      OR lower(coalesce(member_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    )
    WITH CHECK (
      auth.uid() = auth_user_id
      OR lower(coalesce(member_email, '')) = lower(coalesce(auth.jwt() ->> 'email', ''))
    );

-- Prevent non-admin members from tampering with admin-managed columns
CREATE OR REPLACE FUNCTION public.enforce_member_update_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF NOT public.is_ignitex_admin() THEN
    IF NEW.name IS DISTINCT FROM OLD.name
       OR NEW.role IS DISTINCT FROM OLD.role
       OR NEW.photo_url IS DISTINCT FROM OLD.photo_url
       OR NEW.is_faculty IS DISTINCT FROM OLD.is_faculty
       OR NEW.order_index IS DISTINCT FROM OLD.order_index
       OR NEW.parent_id IS DISTINCT FROM OLD.parent_id
       OR NEW.member_email IS DISTINCT FROM OLD.member_email
       OR NEW.course IS DISTINCT FROM OLD.course THEN
      RAISE EXCEPTION 'Only the club admin can modify name, role, photo, hierarchy, course, or login email.';
    END IF;
    IF OLD.auth_user_id IS NOT NULL AND NEW.auth_user_id IS DISTINCT FROM OLD.auth_user_id THEN
      RAISE EXCEPTION 'Cannot reassign auth_user_id.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enforce_member_update_columns ON team_members;
CREATE TRIGGER trg_enforce_member_update_columns
    BEFORE UPDATE ON team_members
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_member_update_columns();

-- ---- REGISTRATIONS (Strict PII Protection & Open Events Only) ----
DROP POLICY IF EXISTS "Allow public read access to registrations" ON registrations;
DROP POLICY IF EXISTS "Allow public insert to registrations" ON registrations;
CREATE POLICY "Allow public insert to registrations"
    ON registrations FOR INSERT
    WITH CHECK (
      EXISTS (
        SELECT 1 FROM events
        WHERE events.id = registrations.event_id
          AND events.status IN ('open', 'upcoming')
      )
    );

DROP POLICY IF EXISTS "Allow admin full access to registrations" ON registrations;
CREATE POLICY "Allow admin full access to registrations"
    ON registrations FOR ALL
    TO authenticated
    USING (public.is_ignitex_admin())
    WITH CHECK (public.is_ignitex_admin());

-- ---- CONTACT SUBMISSIONS (Admin Only — Public Form Disabled) ----
DROP POLICY IF EXISTS "Allow public read access to contact_submissions" ON contact_submissions;
DROP POLICY IF EXISTS "Allow public insert to contact_submissions" ON contact_submissions;

DROP POLICY IF EXISTS "Allow admin full access to contact_submissions" ON contact_submissions;
CREATE POLICY "Allow admin full access to contact_submissions"
    ON contact_submissions FOR ALL
    TO authenticated
    USING (public.is_ignitex_admin())
    WITH CHECK (public.is_ignitex_admin());

-- ---- EVENT PHOTOS (Public Gallery Read, Admin Write) ----
DROP POLICY IF EXISTS "Allow public read access to event_photos" ON event_photos;
CREATE POLICY "Allow public read access to event_photos"
    ON event_photos FOR SELECT
    USING (true);

DROP POLICY IF EXISTS "Allow admin full access to event_photos" ON event_photos;
CREATE POLICY "Allow admin full access to event_photos"
    ON event_photos FOR ALL
    TO authenticated
    USING (public.is_ignitex_admin())
    WITH CHECK (public.is_ignitex_admin());

-- ==========================================
-- 3. Seed Data
-- ==========================================
-- Events and team members are managed dynamically via /admin (no mock data seeded).

-- ==========================================
-- 4. Supabase Storage Bucket for Member Photos
-- ==========================================
INSERT INTO storage.buckets (id, name, public)
VALUES ('member-photos', 'member-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read access to member photos" ON storage.objects;
CREATE POLICY "Public read access to member photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'member-photos');

DROP POLICY IF EXISTS "Admin upload member photos" ON storage.objects;
CREATE POLICY "Admin upload member photos"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'member-photos' AND public.is_ignitex_admin());

DROP POLICY IF EXISTS "Admin update member photos" ON storage.objects;
CREATE POLICY "Admin update member photos"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'member-photos' AND public.is_ignitex_admin());

DROP POLICY IF EXISTS "Admin delete member photos" ON storage.objects;
CREATE POLICY "Admin delete member photos"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'member-photos' AND public.is_ignitex_admin());

-- Supabase Storage Bucket for Event Gallery & Thumbnails
INSERT INTO storage.buckets (id, name, public)
VALUES ('gallery-photos', 'gallery-photos', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read access to gallery photos" ON storage.objects;
CREATE POLICY "Public read access to gallery photos"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'gallery-photos');

DROP POLICY IF EXISTS "Admin upload gallery photos" ON storage.objects;
CREATE POLICY "Admin upload gallery photos"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'gallery-photos' AND public.is_ignitex_admin());

DROP POLICY IF EXISTS "Admin update gallery photos" ON storage.objects;
CREATE POLICY "Admin update gallery photos"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'gallery-photos' AND public.is_ignitex_admin());

DROP POLICY IF EXISTS "Admin delete gallery photos" ON storage.objects;
CREATE POLICY "Admin delete gallery photos"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'gallery-photos' AND public.is_ignitex_admin());
