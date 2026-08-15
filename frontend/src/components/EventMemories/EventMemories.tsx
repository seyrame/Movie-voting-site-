"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Image as ImageIcon,
  Play,
  Sparkles,
  Trash2,
  Upload,
  User,
  X,
} from "lucide-react";
import { createPortal } from "react-dom";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/utils/cn";
import {
  getAdminKey,
  cinevoteApi,
  ApiError,
} from "@/services/cinevote";
import {
  useCreateEventMemory,
  useDeleteEventMemory,
} from "@/hooks/useCineVote";
import type { EventMemory } from "@/types";

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

const isImage = (file: File) => file.type.startsWith("image/");
const isVideo = (file: File) => file.type.startsWith("video/");

/* Subtle SVG film grain used to give the lightbox a cinematic texture. */
const GRAIN =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix type='saturate' values='0'/></filter><rect width='100%' height='100%' filter='url(%23n)' opacity='0.55'/></svg>`,
  );

/** A sparse repeating "sprocket hole" row that reads as a film strip edge. */
function FilmStrip({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={cn(
        "h-3 w-full opacity-60",
        "bg-[repeating-linear-gradient(90deg,var(--color-surface-light)_0_10px,transparent_10px_26px)]",
        className,
      )}
    />
  );
}

export function MemoriesGallery({
  eventId,
  eventTitle,
  memories,
}: {
  eventId: string;
  eventTitle: string;
  memories: EventMemory[];
}) {
  // Admin state lives in sessionStorage (browser-only). Reading it during
  // render would make the server-rendered HTML (which has no sessionStorage →
  // isAdmin=false) differ from the hydrated client (organizer → isAdmin=true),
  // a hydration mismatch. Resolve it after mount instead.
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    try {
      setIsAdmin(Boolean(getAdminKey()));
    } catch {
      setIsAdmin(false);
    }
  }, []);
  const [expanded, setExpanded] = useState(false);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);

  const count = memories.length;

  const scrollByCard = () => {
    const el = rowRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-memory-card]");
    const step = card ? card.offsetWidth + 16 : el.clientWidth * 0.8;
    el.scrollBy({ left: step, behavior: "smooth" });
  };

  const scrollByCardBack = () => {
    const el = rowRef.current;
    if (!el) return;
    const card = el.querySelector<HTMLElement>("[data-memory-card]");
    const step = card ? card.offsetWidth + 16 : el.clientWidth * 0.8;
    el.scrollBy({ left: -step, behavior: "smooth" });
  };

  return (
    <div className="mt-4 border-t border-white/5 pt-4">
      {/* Header row — a premium "archive" bar with gold accents. */}
      <div className="group/bar relative flex items-center gap-3">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="grid size-9 shrink-0 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating">
            <Clapperboard className="size-4" />
          </span>
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              className="inline-flex items-center gap-2 text-left text-sm font-semibold text-text transition-colors hover:text-rating"
              aria-expanded={expanded}
            >
              <span>Memories from this night</span>
              {count > 0 && (
                <span className="rounded-full border border-rating/30 bg-rating/10 px-2 py-0.5 text-xs font-bold tabular-nums text-rating">
                  {count}
                </span>
              )}
              <motion.span
                animate={{ rotate: expanded ? 180 : 0 }}
                transition={{ duration: 0.25 }}
                className="text-muted"
              >
                <ChevronDown className="size-4" />
              </motion.span>
            </button>
            <p className="mt-0.5 hidden text-xs text-muted sm:block">
              {count > 0
                ? "Photos & clips from that Movie Night."
                : "Photos & clips from this Movie Night will appear here."}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {count > 1 && expanded && (
            <div className="hidden items-center gap-1.5 sm:flex">
              <button
                type="button"
                onClick={scrollByCardBack}
                aria-label="Previous memories"
                className="grid size-9 place-items-center rounded-full border border-white/10 bg-surface/70 text-muted backdrop-blur transition-all hover:border-rating/50 hover:text-rating"
              >
                <ChevronLeft className="size-4" />
              </button>
              <button
                type="button"
                onClick={scrollByCard}
                aria-label="Next memories"
                className="grid size-9 place-items-center rounded-full border border-white/10 bg-surface/70 text-muted backdrop-blur transition-all hover:border-rating/50 hover:text-rating"
              >
                <ChevronRight className="size-4" />
              </button>
            </div>
          )}
          {isAdmin && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => setUploadOpen(true)}
              className="border border-rating/25 hover:border-rating/60 hover:text-rating"
            >
              <Upload className="size-4" /> Add a memory
            </Button>
          )}
        </div>
      </div>

      {/* Expanded Netflix-style row of film-still cards. */}
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="memories-row"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}
            className="overflow-hidden"
          >
            <div className="pt-4">
              <div className="relative">
                <FilmStrip className="mb-4" />

                {count > 0 ? (
                  <>
                    <div
                      ref={rowRef}
                      className="hide-scrollbar -mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-5 pb-2 pt-1"
                    >
                      {memories.map((memory, i) => (
                        <MemoryTile
                          key={memory.id}
                          memory={memory}
                          isAdmin={isAdmin}
                          index={i}
                          onOpen={() => setLightboxIndex(i)}
                        />
                      ))}
                    </div>

                    {/* Edge fade for a "peek" Netflix effect. */}
                    <div
                      aria-hidden
                      className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-background to-transparent sm:w-20"
                    />
                  </>
                ) : isAdmin ? (
                  <button
                    type="button"
                    onClick={() => setUploadOpen(true)}
                    className="group flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-surface/40 px-6 py-12 text-center transition-all hover:border-rating/50 hover:bg-surface/60"
                  >
                    <span className="grid size-12 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating transition-transform duration-300 group-hover:scale-110">
                      <Camera className="size-5" />
                    </span>
                    <span className="text-sm font-medium text-text">
                      Preserve this night on film
                    </span>
                    <span className="max-w-sm text-xs text-muted">
                      Share a photo or a short clip so this Movie Night lives on
                      in the community archive.
                    </span>
                  </button>
                ) : (
                  <div className="flex w-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-white/15 bg-surface/40 px-6 py-12 text-center">
                    <span className="grid size-12 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating">
                      <Camera className="size-5" />
                    </span>
                    <span className="text-sm font-medium text-text">
                      No photos &amp; clips yet
                    </span>
                    <span className="max-w-sm text-xs text-muted">
                      Moments from this Movie Night will be added to the archive
                      soon.
                    </span>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <UploadMemoryModal
        open={uploadOpen}
        eventId={eventId}
        eventTitle={eventTitle}
        onClose={() => setUploadOpen(false)}
        onCreated={() => setExpanded(true)}
      />

      <MemoryProjector
        memories={memories}
        eventTitle={eventTitle}
        index={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onNavigate={setLightboxIndex}
      />
    </div>
  );
}

function MemoryTile({
  memory,
  isAdmin,
  index,
  onOpen,
}: {
  memory: EventMemory;
  isAdmin: boolean;
  index: number;
  onOpen: () => void;
}) {
  const { mutateAsync: remove } = useDeleteEventMemory();
  const [removing, setRemoving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const isClip = memory.kind === "VIDEO";

  const handleRemove = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!window.confirm("Delete this memory?")) return;
    setRemoving(true);
    try {
      await remove({ eventId: memory.eventId, memoryId: memory.id });
    } catch {
      setRemoving(false);
    }
  };

  return (
    <motion.div
      data-memory-card
      initial={{ opacity: 0, y: 16, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: index * 0.05, duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
      className="group relative w-40 shrink-0 snap-start sm:w-44 lg:w-48"
    >
      <button
        type="button"
        onClick={onOpen}
        onMouseEnter={() => setPreviewing(true)}
        onMouseLeave={() => setPreviewing(false)}
        className={cn(
          "relative block aspect-[3/4] w-full overflow-hidden rounded-2xl border bg-surface-light",
          isClip
            ? "border-white/15 transition-all duration-300 group-hover:border-rating/70 group-hover:shadow-[0_8px_40px_-8px_rgba(245,197,24,0.35)]"
            : "border-white/10 transition-all duration-300 group-hover:border-white/30 group-hover:shadow-[0_8px_40px_-12px_rgba(229,9,20,0.45)]",
        )}
        aria-label={`View memory${memory.caption ? `: ${memory.caption}` : ""}`}
      >
        {memory.kind === "VIDEO" ? (
          <>
            <video
              src={memory.url}
              muted
              playsInline
              autoPlay={previewing}
              loop={previewing}
              preload="metadata"
              className="size-full object-cover"
            />
            <div className="absolute inset-0 bg-black/10" />
            {/* Play badge — gold "film" ring. */}
            <span className="absolute inset-0 grid place-items-center">
              <motion.span
                initial={{ scale: 0.9, opacity: 0.8 }}
                whileHover={{ scale: 1.08 }}
                className="grid size-12 place-items-center rounded-full border border-rating/60 bg-black/50 text-rating backdrop-blur-sm transition-all duration-300 group-hover:scale-110 group-hover:border-rating group-hover:shadow-[0_0_24px_rgba(245,197,24,0.5)]"
              >
                <Play className="size-5 fill-current" />
              </motion.span>
            </span>
          </>
        ) : (
          <img
            src={memory.url}
            alt={memory.caption ?? "Movie Night memory"}
            loading="lazy"
            decoding="async"
            className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-110"
          />
        )}

        {/* Bottom caption + attribution gradient. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-3 pt-10">
          {memory.caption && (
            <p className="line-clamp-2 text-xs font-medium leading-snug text-white">
              {memory.caption}
            </p>
          )}
          {memory.name && (
            <p className="mt-1 inline-flex items-center gap-1 text-[11px] text-white/70">
              <User className="size-3" /> {memory.name}
            </p>
          )}
        </div>

        {/* Hover playback shimmer for video tiles. */}
        {isClip && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          >
            <span className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-rating to-transparent" />
          </span>
        )}
      </button>

      {isAdmin && (
        <button
          type="button"
          onClick={handleRemove}
          disabled={removing}
          aria-label="Delete memory"
          title="Delete memory (admin)"
          className="absolute right-2 top-2 z-10 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-accent focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-40"
        >
          {removing ? (
            <span className="size-3 animate-spin rounded-full border border-white/40 border-t-white" />
          ) : (
            <Trash2 className="size-3.5" />
          )}
        </button>
      )}
    </motion.div>
  );
}

/* ------------------------------------------------------------------ */
/* "The Projector" — full-screen cinematic lightbox with thumbnails.    */
/* ------------------------------------------------------------------ */

function MemoryProjector({
  memories,
  eventTitle,
  index,
  onClose,
  onNavigate,
}: {
  memories: EventMemory[];
  eventTitle: string;
  index: number | null;
  onClose: () => void;
  onNavigate: (index: number) => void;
}) {
  const current =
    index === null ? null : (memories[index] ?? null);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" && index < memories.length - 1)
        onNavigate(index + 1);
      if (e.key === "ArrowLeft" && index > 0) onNavigate(index - 1);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [index, memories.length, onClose, onNavigate]);

  if (typeof document === "undefined") return null;

  const isClip = current?.kind === "VIDEO";
  const canGoPrev = index !== null && index > 0;
  const canGoNext = index !== null && index < memories.length - 1;
  const goPrev = () => {
    if (index !== null && index > 0) onNavigate(index - 1);
  };
  const goNext = () => {
    if (index !== null && index < memories.length - 1) onNavigate(index + 1);
  };

  return createPortal(
    <AnimatePresence>
      {current && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Memory viewer"
          className="fixed inset-0 z-[120] flex flex-col bg-black"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          {/* Ambient glow + film grain texture. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(245,197,24,0.06),transparent_60%)]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 opacity-[0.07] mix-blend-overlay"
            style={{ backgroundImage: `url("${GRAIN}")` }}
          />
          {/* Vignette. */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_55%,rgba(0,0,0,0.75))]"
          />

          {/* Top bar. */}
          <div className="relative z-10 flex items-center justify-between px-4 py-4 sm:px-6">
            <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.3em] text-rating">
              <Sparkles className="size-4" /> {eventTitle} · Archives
            </p>
            <button
              type="button"
              aria-label="Close viewer"
              onClick={onClose}
              className="grid size-10 place-items-center rounded-full border border-white/15 bg-black/50 text-white backdrop-blur transition-all hover:border-rating hover:text-rating"
            >
              <X className="size-5" />
            </button>
          </div>

          {/* Stage. */}
          <div className="relative z-10 flex min-h-0 flex-1 items-center justify-center px-4 sm:px-16">
            <AnimatePresence mode="wait" initial={false}>
              <motion.div
                key={current.id}
                initial={{ opacity: 0, scale: 0.98, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.98, y: -8 }}
                transition={{ duration: 0.25 }}
                className="flex max-h-full w-full items-center justify-center"
              >
                <div className="relative max-h-full w-full overflow-hidden rounded-xl border border-white/10 bg-black shadow-[0_40px_120px_-30px_rgba(245,197,24,0.25)]">
                  {isClip ? (
                    <video
                      src={current.url}
                      controls
                      autoPlay
                      playsInline
                      className="max-h-[72vh] w-full object-contain"
                    />
                  ) : (
                    <img
                      src={current.url}
                      alt={current.caption ?? "Movie Night memory"}
                      className="max-h-[72vh] w-auto object-contain"
                    />
                  )}
                  {/* Gold hairline under the frame. */}
                  <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-rating/70 to-transparent" />
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Prev / next. */}
            {canGoPrev && (
              <button
                type="button"
                aria-label="Previous memory"
                onClick={goPrev}
                className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur transition-all hover:border-rating hover:text-rating sm:left-6 sm:size-12"
              >
                <ChevronLeft className="size-5" />
              </button>
            )}
            {canGoNext && (
              <button
                type="button"
                aria-label="Next memory"
                onClick={goNext}
                className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-white/15 bg-black/60 text-white backdrop-blur transition-all hover:border-rating hover:text-rating sm:right-6 sm:size-12"
              >
                <ChevronRight className="size-5" />
              </button>
            )}
          </div>

          {/* Caption bar. */}
          <div className="relative z-10 mx-auto w-full max-w-3xl px-6 pb-4 text-center">
            {current.caption && (
              <motion.p
                key={`caption-${current.id}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="font-display text-base font-semibold text-white sm:text-lg"
              >
                {current.caption}
              </motion.p>
            )}
            {current.name && (
              <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted">
                <User className="size-3.5 text-rating" />
                Shared by <span className="font-medium text-text">{current.name}</span>
              </p>
            )}
          </div>

          {/* Film-strip thumbnail rail. */}
          {memories.length > 1 && (
            <div className="relative z-10 mx-auto mb-5 w-full max-w-3xl px-6">
              <FilmStrip className="mb-3" />
              <div className="flex items-center justify-center gap-2.5 overflow-x-auto pb-1">
                {memories.map((memory, i) => (
                  <button
                    key={memory.id}
                    type="button"
                    onClick={() => onNavigate(i)}
                    aria-label={`Jump to memory ${i + 1}`}
                    aria-current={i === index}
                    className={cn(
                      "relative aspect-[3/4] w-12 shrink-0 overflow-hidden rounded-md border transition-all duration-300 sm:w-14",
                      i === index
                        ? "border-rating shadow-[0_0_16px_rgba(245,197,24,0.45)]"
                        : "border-white/15 opacity-50 hover:opacity-100",
                    )}
                  >
                    {memory.kind === "VIDEO" ? (
                      <video
                        src={memory.url}
                        muted
                        playsInline
                        preload="metadata"
                        className="size-full object-cover"
                      />
                    ) : (
                      <img
                        src={memory.url}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    )}
                    {memory.kind === "VIDEO" && (
                      <span className="absolute inset-0 grid place-items-center bg-black/40">
                        <Play className="size-3 fill-current text-rating" />
                      </span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function UploadMemoryModal({
  open,
  eventId,
  eventTitle,
  onClose,
  onCreated,
}: {
  open: boolean;
  eventId: string;
  eventTitle: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { mutateAsync: createMemory, isPending: creating } =
    useCreateEventMemory();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  // Release the preview object URL when the selection is cleared/replaced.
  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const pickFile = (f: File | undefined | null) => {
    setError(null);
    setNotice(null);
    if (!f) return;
    if (!isImage(f) && !isVideo(f)) {
      setError("Only images or MP4/WebM/MOV videos are accepted.");
      return;
    }
    if (isImage(f) && f.size > MAX_IMAGE_BYTES) {
      setError("Images must be 5 MB or smaller.");
      return;
    }
    if (isVideo(f) && f.size > MAX_VIDEO_BYTES) {
      setError("Videos must be 200 MB or smaller.");
      return;
    }
    setFile(f);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    if (!file) {
      setError("Choose a photo or video first.");
      return;
    }
    try {
      setNotice("Uploading…");
      const url = await cinevoteApi.uploadFile(file);
      setNotice("Adding to this night…");
      await createMemory({
        eventId,
        url,
        caption: caption.trim() || null,
        name: name.trim() || null,
      });
      setFile(null);
      setCaption("");
      setName("");
      onCreated();
      onClose();
    } catch (err) {
      setNotice(null);
      setError(
        err instanceof ApiError
          ? err.message
          : err instanceof Error
            ? err.message
            : "Upload failed. Try again.",
      );
    }
  };

  const uploading = creating || notice !== null;

  return (
    <Modal open={open} onClose={onClose} title={`Share from ${eventTitle}`}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={ACCEPT}
            className="hidden"
            onChange={(e) => pickFile(e.target.files?.[0])}
          />
          {file ? (
            <div className="relative overflow-hidden rounded-lg border border-white/10 bg-black">
              {isVideo(file) ? (
                <video
                  src={preview ?? undefined}
                  muted
                  controls
                  playsInline
                  className="max-h-56 w-full object-contain"
                />
              ) : (
                <img
                  src={preview ?? undefined}
                  alt="Selected memory preview"
                  className="mx-auto max-h-56 w-auto"
                />
              )}
              <button
                type="button"
                aria-label="Remove selected file"
                onClick={() => {
                  setFile(null);
                  setNotice(null);
                  setError(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-black/70 text-white hover:bg-accent"
              >
                <X className="size-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="group flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-background py-10 text-sm text-muted transition-colors hover:border-rating/60 hover:text-text"
            >
              <span className="grid size-11 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating transition-transform duration-300 group-hover:scale-110">
                <ImageIcon className="size-5" />
              </span>
              Choose a photo or video
              <span className="text-xs text-muted/70">
                JPEG/PNG/WebP/GIF up to 5 MB · MP4/WebM/MOV up to 200 MB
              </span>
            </button>
          )}
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="mem-caption">
            Caption <span className="text-muted">(optional)</span>
          </label>
          <Input
            id="mem-caption"
            placeholder="What's happening in this memory?"
            value={caption}
            maxLength={300}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium" htmlFor="mem-name">
            Your name <span className="text-muted">(optional)</span>
          </label>
          <Input
            id="mem-name"
            placeholder="Anonymous"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        {notice && <p className="text-sm text-emerald-400">{notice}</p>}
        {error && <p className="text-sm text-accent">{error}</p>}

        <Button type="submit" className="w-full" disabled={uploading || !file}>
          {creating ? "Saving…" : "Share memory"}
        </Button>
      </form>
    </Modal>
  );
}
