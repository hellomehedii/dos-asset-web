CREATE TABLE public.homepage_popup (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  is_active BOOLEAN NOT NULL DEFAULT false,
  heading TEXT NOT NULL DEFAULT 'Our New Land Share Project',
  youtube_url TEXT,
  video_enabled BOOLEAN NOT NULL DEFAULT true,
  cta_enabled BOOLEAN NOT NULL DEFAULT false,
  cta_text TEXT,
  cta_link TEXT,
  display_frequency TEXT NOT NULL DEFAULT 'once_per_session'
    CHECK (display_frequency IN ('every_visit', 'once_per_session', 'once_per_visitor')),
  popup_delay INTEGER NOT NULL DEFAULT 3 CHECK (popup_delay BETWEEN 0 AND 300),
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  show_on_homepage BOOLEAN NOT NULL DEFAULT true,
  show_on_mobile BOOLEAN NOT NULL DEFAULT true,
  show_on_desktop BOOLEAN NOT NULL DEFAULT true,
  popup_width INTEGER NOT NULL DEFAULT 850 CHECK (popup_width BETWEEN 360 AND 1200),
  video_aspect_ratio TEXT NOT NULL DEFAULT '16:9'
    CHECK (video_aspect_ratio IN ('16:9', '4:3', '1:1', '9:16')),
  background_color TEXT NOT NULL DEFAULT '#ffffff'
    CHECK (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  overlay_color TEXT NOT NULL DEFAULT '#000000'
    CHECK (overlay_color ~ '^#[0-9A-Fa-f]{6}$'),
  overlay_opacity INTEGER NOT NULL DEFAULT 75 CHECK (overlay_opacity BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX homepage_popup_singleton ON public.homepage_popup ((true));

ALTER TABLE public.homepage_popup ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public can view active homepage popup"
  ON public.homepage_popup
  FOR SELECT
  USING (is_active = true);

CREATE POLICY "Admins can manage homepage popup"
  ON public.homepage_popup
  FOR ALL
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER trg_homepage_popup_updated
  BEFORE UPDATE ON public.homepage_popup
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

INSERT INTO public.homepage_popup DEFAULT VALUES
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime')
     AND NOT EXISTS (
       SELECT 1 FROM pg_publication_tables
       WHERE pubname = 'supabase_realtime'
         AND schemaname = 'public'
         AND tablename = 'homepage_popup'
     ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.homepage_popup;
  END IF;
END $$;
