import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { getYouTubeEmbedUrl, isSafePopupLink } from "@/lib/homepagePopup";
import type { Tables, TablesInsert, TablesUpdate } from "@/integrations/supabase/types";

type PopupSettings = Tables<"homepage_popup">;
type PopupFormData = Omit<PopupSettings, "id" | "created_at" | "updated_at">;

const defaults: PopupFormData = {
  is_active: false,
  heading: "Our New Land Share Project",
  youtube_url: "",
  video_enabled: true,
  cta_enabled: false,
  cta_text: "",
  cta_link: "",
  display_frequency: "once_per_session",
  popup_delay: 3,
  start_date: null,
  end_date: null,
  show_on_homepage: true,
  show_on_mobile: true,
  show_on_desktop: true,
  popup_width: 850,
  video_aspect_ratio: "16:9",
  background_color: "#ffffff",
  overlay_color: "#000000",
  overlay_opacity: 75,
};

const toLocalDateTime = (value: string | null) => {
  if (!value) return "";
  const date = new Date(value);
  const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return localDate.toISOString().slice(0, 16);
};

const ToggleField = ({
  label,
  checked,
  onCheckedChange,
}: {
  label: string;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
}) => (
  <div className="flex items-center justify-between gap-4 rounded-lg border border-border p-3">
    <Label className="cursor-pointer">{label}</Label>
    <Switch checked={checked} onCheckedChange={onCheckedChange} />
  </div>
);

const HomepagePopupManager = () => {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<PopupFormData>(defaults);
  const hasUnsavedChanges = useRef(false);

  const { data: popup, isLoading, error: loadError } = useQuery({
    queryKey: ["homepage-popup-admin"],
    queryFn: async () => {
      const { data, error } = await supabase.from("homepage_popup").select("*").maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (!popup || hasUnsavedChanges.current) return;
    setFormData({
      is_active: popup.is_active,
      heading: popup.heading,
      youtube_url: popup.youtube_url || "",
      video_enabled: popup.video_enabled,
      cta_enabled: popup.cta_enabled,
      cta_text: popup.cta_text || "",
      cta_link: popup.cta_link || "",
      display_frequency: popup.display_frequency,
      popup_delay: popup.popup_delay,
      start_date: popup.start_date,
      end_date: popup.end_date,
      show_on_homepage: popup.show_on_homepage,
      show_on_mobile: popup.show_on_mobile,
      show_on_desktop: popup.show_on_desktop,
      popup_width: popup.popup_width,
      video_aspect_ratio: popup.video_aspect_ratio,
      background_color: popup.background_color,
      overlay_color: popup.overlay_color,
      overlay_opacity: popup.overlay_opacity,
    });
  }, [popup]);

  const saveMutation = useMutation({
    mutationFn: async (data: PopupFormData) => {
      const payload = {
        ...data,
        youtube_url: (data.youtube_url || "").trim() || null,
        cta_text: (data.cta_text || "").trim() || null,
        cta_link: (data.cta_link || "").trim() || null,
        start_date: data.start_date ? new Date(data.start_date).toISOString() : null,
        end_date: data.end_date ? new Date(data.end_date).toISOString() : null,
      };

      if (popup) {
        const { error } = await supabase.from("homepage_popup").update(payload as TablesUpdate<"homepage_popup">).eq("id", popup.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from("homepage_popup").insert(payload as TablesInsert<"homepage_popup">);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      hasUnsavedChanges.current = false;
      queryClient.invalidateQueries({ queryKey: ["homepage-popup"] });
      queryClient.invalidateQueries({ queryKey: ["homepage-popup-admin"] });
      toast({ title: "Homepage popup settings saved." });
    },
    onError: (saveError: Error) => {
      toast({ title: "Could not save popup settings", description: saveError.message, variant: "destructive" });
    },
  });

  const setField = <K extends keyof PopupFormData>(key: K, value: PopupFormData[K]) => {
    hasUnsavedChanges.current = true;
    setFormData((current) => ({ ...current, [key]: value }));
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!formData.heading.trim()) {
      toast({ title: "Enter a popup heading.", variant: "destructive" });
      return;
    }
    if (formData.is_active && formData.video_enabled && !getYouTubeEmbedUrl(formData.youtube_url)) {
      toast({ title: "Enter a valid YouTube video URL or disable the video.", variant: "destructive" });
      return;
    }
    if (formData.is_active && formData.cta_enabled && (!(formData.cta_text || "").trim() || !isSafePopupLink((formData.cta_link || "").trim()))) {
      toast({ title: "Enter CTA text and a valid http(s) URL or site-relative link.", variant: "destructive" });
      return;
    }
    if (formData.start_date && formData.end_date && new Date(formData.start_date) > new Date(formData.end_date)) {
      toast({ title: "The end date must be after the start date.", variant: "destructive" });
      return;
    }

    saveMutation.mutate({
      ...formData,
      start_date: formData.start_date ? new Date(formData.start_date).toISOString() : null,
      end_date: formData.end_date ? new Date(formData.end_date).toISOString() : null,
    });
  };

  if (isLoading) return <p className="text-muted-foreground">Loading popup settings...</p>;
  if (loadError) return <p role="alert" className="text-destructive">Could not load popup settings: {loadError.message}</p>;

  return (
    <div className="max-w-4xl">
      <div className="mb-8 flex items-center gap-3">
        <Video className="h-8 w-8 text-primary" />
        <div>
          <h1 className="text-2xl font-bold text-foreground">Homepage Popup Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage the promotional video popup shown on the homepage.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <section className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <h2 className="font-semibold">Popup Settings</h2>
          <ToggleField label="Enable popup" checked={formData.is_active} onCheckedChange={(value) => setField("is_active", value)} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="popup-heading">Popup heading</Label>
              <Input id="popup-heading" value={formData.heading} onChange={(event) => setField("heading", event.target.value)} required maxLength={160} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="popup-youtube-url">YouTube video URL</Label>
              <Input id="popup-youtube-url" type="url" placeholder="https://www.youtube.com/watch?v=..." value={formData.youtube_url || ""} onChange={(event) => setField("youtube_url", event.target.value)} />
            </div>
          </div>
          <ToggleField label="Enable YouTube video" checked={formData.video_enabled} onCheckedChange={(value) => setField("video_enabled", value)} />
          <ToggleField label="Enable CTA button" checked={formData.cta_enabled} onCheckedChange={(value) => setField("cta_enabled", value)} />
          {formData.cta_enabled && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="popup-cta-text">CTA button text</Label>
                <Input id="popup-cta-text" value={formData.cta_text || ""} onChange={(event) => setField("cta_text", event.target.value)} maxLength={80} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="popup-cta-link">CTA button link</Label>
                <Input id="popup-cta-link" value={formData.cta_link || ""} onChange={(event) => setField("cta_link", event.target.value)} placeholder="/projects or https://..." />
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="popup-frequency">Display frequency</Label>
              <select id="popup-frequency" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={formData.display_frequency} onChange={(event) => setField("display_frequency", event.target.value as PopupSettings["display_frequency"])}>
                <option value="every_visit">Every Visit</option>
                <option value="once_per_session">Once Per Session</option>
                <option value="once_per_visitor">Once Per Visitor</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-delay">Popup delay (seconds)</Label>
              <Input id="popup-delay" type="number" min={0} max={300} value={formData.popup_delay} onChange={(event) => setField("popup_delay", Number(event.target.value))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-start">Start date (optional)</Label>
              <Input id="popup-start" type="datetime-local" value={toLocalDateTime(formData.start_date)} onChange={(event) => setField("start_date", event.target.value ? new Date(event.target.value).toISOString() : null)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-end">End date (optional)</Label>
              <Input id="popup-end" type="datetime-local" value={toLocalDateTime(formData.end_date)} onChange={(event) => setField("end_date", event.target.value ? new Date(event.target.value).toISOString() : null)} />
            </div>
          </div>
        </section>

        <section className="space-y-5 rounded-xl border border-border bg-card p-5 sm:p-6">
          <h2 className="font-semibold">Display Settings</h2>
          <ToggleField label="Show on homepage" checked={formData.show_on_homepage} onCheckedChange={(value) => setField("show_on_homepage", value)} />
          <div className="grid gap-3 sm:grid-cols-2">
            <ToggleField label="Show on mobile" checked={formData.show_on_mobile} onCheckedChange={(value) => setField("show_on_mobile", value)} />
            <ToggleField label="Show on desktop" checked={formData.show_on_desktop} onCheckedChange={(value) => setField("show_on_desktop", value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="popup-width">Popup width (360–1200px)</Label>
              <Input id="popup-width" type="number" min={360} max={1200} value={formData.popup_width} onChange={(event) => setField("popup_width", Number(event.target.value))} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-aspect-ratio">Video aspect ratio</Label>
              <select id="popup-aspect-ratio" className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={formData.video_aspect_ratio} onChange={(event) => setField("video_aspect_ratio", event.target.value as PopupSettings["video_aspect_ratio"])}>
                <option value="16:9">16:9 — Widescreen</option>
                <option value="4:3">4:3 — Standard</option>
                <option value="1:1">1:1 — Square</option>
                <option value="9:16">9:16 — Portrait</option>
              </select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-background-color">Popup background color</Label>
              <Input id="popup-background-color" type="color" className="h-10 p-1" value={formData.background_color} onChange={(event) => setField("background_color", event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="popup-overlay-color">Overlay color</Label>
              <Input id="popup-overlay-color" type="color" className="h-10 p-1" value={formData.overlay_color} onChange={(event) => setField("overlay_color", event.target.value)} />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="popup-overlay-opacity">Overlay opacity ({formData.overlay_opacity}%)</Label>
              <Input id="popup-overlay-opacity" type="range" min={0} max={100} value={formData.overlay_opacity} onChange={(event) => setField("overlay_opacity", Number(event.target.value))} />
            </div>
          </div>
        </section>

        <Button type="submit" disabled={saveMutation.isPending} className="min-w-36">
          <Save className="mr-2 h-4 w-4" />
          {saveMutation.isPending ? "Saving..." : "Save Settings"}
        </Button>
      </form>
    </div>
  );
};

export default HomepagePopupManager;
