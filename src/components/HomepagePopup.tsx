import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useIsMobile } from "@/hooks/use-mobile";
import { getYouTubeEmbedUrl, isSafePopupLink } from "@/lib/homepagePopup";
import type { Tables } from "@/integrations/supabase/types";

type PopupSettings = Tables<"homepage_popup">;

const getHeadingColor = (hexColor: string) => {
  const red = parseInt(hexColor.slice(1, 3), 16);
  const green = parseInt(hexColor.slice(3, 5), 16);
  const blue = parseInt(hexColor.slice(5, 7), 16);
  const luminance = (0.2126 * red + 0.7152 * green + 0.0722 * blue) / 255;
  return luminance > 0.55 ? "#111827" : "#ffffff";
};

const getFrequencyStorage = (frequency: PopupSettings["display_frequency"]) => {
  if (frequency === "once_per_session") return window.sessionStorage;
  if (frequency === "once_per_visitor") return window.localStorage;
  return null;
};

const canDisplayPopup = (popup: PopupSettings | null | undefined, isMobile: boolean) => {
  if (!popup || !popup.show_on_homepage || (isMobile ? !popup.show_on_mobile : !popup.show_on_desktop)) return false;
  if (popup.start_date && new Date(popup.start_date).getTime() > Date.now()) return false;
  if (popup.end_date && new Date(popup.end_date).getTime() < Date.now()) return false;
  if (popup.video_enabled && !getYouTubeEmbedUrl(popup.youtube_url)) return false;
  if (popup.cta_enabled && (!popup.cta_text || !isSafePopupLink(popup.cta_link || ""))) return false;
  return true;
};

const HomepagePopup = () => {
  const isMobile = useIsMobile();
  const [isOpen, setIsOpen] = useState(false);
  const hasShown = useRef(false);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const { data: popup, error } = useQuery({
    queryKey: ["homepage-popup"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("homepage_popup")
        .select("*")
        .eq("is_active", true)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  useEffect(() => {
    if (error) console.error("Could not load homepage popup settings:", error);
  }, [error]);

  useEffect(() => {
    if (!canDisplayPopup(popup, isMobile)) return;
    if (hasShown.current) return;

    const storageKey = `homepage-popup:${popup.id}:${popup.display_frequency}`;
    let storage: Storage | null = null;
    try {
      storage = getFrequencyStorage(popup.display_frequency);
      if (storage?.getItem(storageKey)) return;
    } catch (storageError) {
      console.warn("Could not check homepage popup display frequency:", storageError);
    }

    const timeout = window.setTimeout(() => {
      hasShown.current = true;
      setIsOpen(true);
      if (storage) {
        try {
          storage.setItem(storageKey, "shown");
        } catch (storageError) {
          console.warn("Could not save homepage popup display frequency:", storageError);
        }
      }
    }, Math.max(0, popup.popup_delay) * 1000);

    return () => window.clearTimeout(timeout);
  }, [isMobile, popup]);

  useEffect(() => {
    if (isOpen && !canDisplayPopup(popup, isMobile)) setIsOpen(false);
  }, [isMobile, isOpen, popup]);

  useEffect(() => {
    if (!isOpen || !popup) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, popup]);

  const videoUrl = popup?.video_enabled ? getYouTubeEmbedUrl(popup.youtube_url) : null;
  const isExternalLink = popup?.cta_link ? /^https?:\/\//i.test(popup.cta_link) : false;

  return (
    <AnimatePresence>
      {isOpen && popup && (
        <motion.div
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-y-auto p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <div
            aria-hidden="true"
            className="absolute inset-0"
            style={{ backgroundColor: popup.overlay_color, opacity: popup.overlay_opacity / 100 }}
            onMouseDown={() => setIsOpen(false)}
          />
          <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="homepage-popup-heading"
            className="relative z-10 my-auto overflow-hidden rounded-2xl shadow-2xl"
            style={{
              backgroundColor: popup.background_color,
              width: `min(calc(100vw - 2rem), ${popup.popup_width}px)`,
              maxHeight: "calc(100dvh - 2rem)",
            }}
            initial={{ scale: 0.94, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.96, y: 8 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <button
              ref={closeButtonRef}
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close popup"
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white transition hover:bg-black/75 focus:outline-none focus:ring-2 focus:ring-white"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="max-h-[calc(100dvh-2rem)] overflow-y-auto p-5 pt-12 sm:p-8 sm:pt-12">
              <h2
                id="homepage-popup-heading"
                className="mb-5 pr-8 text-center font-serif text-2xl font-semibold leading-tight text-foreground sm:text-3xl"
                style={{ color: getHeadingColor(popup.background_color) }}
              >
                {popup.heading}
              </h2>

              {videoUrl && (
                <div
                  className="overflow-hidden rounded-xl bg-black shadow-lg"
                  style={{ aspectRatio: popup.video_aspect_ratio.replace(":", " / ") }}
                >
                  <iframe
                    className="h-full w-full"
                    src={videoUrl}
                    title={popup.heading}
                    allow="autoplay; encrypted-media; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                  />
                </div>
              )}

              {popup.cta_enabled && popup.cta_text && popup.cta_link && (
                isExternalLink ? (
                  <a
                    href={popup.cta_link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-6 flex w-full items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-semibold text-primary-foreground transition hover:opacity-90"
                  >
                    {popup.cta_text}
                  </a>
                ) : (
                  <Link
                    to={popup.cta_link}
                    onClick={() => setIsOpen(false)}
                    className="mt-6 flex w-full items-center justify-center rounded-lg bg-primary px-6 py-3 text-center font-semibold text-primary-foreground transition hover:opacity-90"
                  >
                    {popup.cta_text}
                  </Link>
                )
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default HomepagePopup;
