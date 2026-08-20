"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Camera, Clapperboard, Image as ImageIcon, Play, Trash2, Upload, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/utils/cn";
import { ApiError, cinevoteApi } from "@/services/cinevote";
import {
  useCreateEventMemory,
  useDeleteEventMemory,
  useEventMemories,
} from "@/hooks/useCineVote";
import type { EventMemory } from "@/types";

const ACCEPT =
  "image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime";
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 200 * 1024 * 1024;

const isImage = (file: File) => file.type.startsWith("image/");
const isVideo = (file: File) => file.type.startsWith("video/");

/**
 * Admin media manager for a completed Movie Night: shows the photos/clips already
 * in the archive and lets the organizer add more (upload + caption) or remove
 * them. Reuses the same upload + memory API as the public History gallery.
 */
export function EventMemoriesAdmin({
  eventId,
  eventTitle,
}: {
  eventId: string;
  eventTitle: string;
}) {
  const { data: allMemories, isLoading } = useEventMemories();
  const memories = useMemo(
    () => (allMemories ?? []).filter((m) => m.eventId === eventId),
    [allMemories, eventId],
  );
  const [uploadOpen, setUploadOpen] = useState(false);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-muted">
          <Clapperboard className="size-4 text-rating" />
          Memories ({memories.length})
        </p>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => setUploadOpen(true)}
        >
          <Upload className="size-4" /> Add image / video
        </Button>
      </div>

      <p className="mb-3 text-xs text-muted">
        Photos and clips from the night shown in the public &ldquo;Previous
        Movie Nights&rdquo; archive.
      </p>

      {isLoading ? (
        <p className="text-sm text-muted">Loading memories…</p>
      ) : memories.length === 0 ? (
        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="group flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-background py-8 text-sm text-muted transition-colors hover:border-rating/60 hover:text-text"
        >
          <span className="grid size-10 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating">
            <Camera className="size-4" />
          </span>
          No memories yet — add a photo or clip from this night.
        </button>
      ) : (
        <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-5">
          {memories.map((memory) => (
            <MemoryAdminCard
              key={memory.id}
              memory={memory}
            />
          ))}
        </div>
      )}

      <UploadAdminMemory
        open={uploadOpen}
        eventId={eventId}
        eventTitle={eventTitle}
        onClose={() => setUploadOpen(false)}
      />
    </div>
  );
}

function MemoryAdminCard({ memory }: { memory: EventMemory }) {
  const { mutateAsync: remove, isPending: removing } = useDeleteEventMemory();
  const [previewing, setPreviewing] = useState(false);
  const isClip = memory.kind === "VIDEO";

  const handleRemove = async () => {
    if (!window.confirm("Delete this memory?")) return;
    try {
      await remove({ eventId: memory.eventId, memoryId: memory.id });
    } catch {
      // error surfaced by the mutation's onError? keep UI responsive
    }
  };

  return (
    <div className="group relative overflow-hidden rounded-lg border border-white/10 bg-surface-light">
      <div
        className="relative aspect-[3/4] w-full overflow-hidden"
        onMouseEnter={() => setPreviewing(true)}
        onMouseLeave={() => setPreviewing(false)}
      >
        {isClip ? (
          <video
            src={memory.url}
            muted
            playsInline
            autoPlay={previewing}
            loop={previewing}
            preload="metadata"
            className="size-full object-cover"
          />
        ) : (
          <img
            src={memory.url}
            alt={memory.caption ?? "Movie Night memory"}
            loading="lazy"
            decoding="async"
            className="size-full object-cover"
          />
        )}
        {isClip && (
          <span className="absolute inset-0 grid place-items-center">
            <span className="grid size-8 place-items-center rounded-full bg-black/50 text-rating">
              <Play className="size-3 fill-current" />
            </span>
          </span>
        )}
      </div>
      {memory.caption && (
        <p className="line-clamp-2 px-2 pb-1.5 pt-1 text-xs text-muted">
          {memory.caption}
        </p>
      )}
      <button
        type="button"
        onClick={handleRemove}
        disabled={removing}
        aria-label="Delete memory"
        title="Delete memory"
        className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-black/60 text-white opacity-0 transition-opacity hover:bg-accent focus-visible:opacity-100 group-hover:opacity-100 disabled:opacity-40"
      >
        {removing ? (
          <span className="size-3 animate-spin rounded-full border border-white/40 border-t-white" />
        ) : (
          <Trash2 className="size-3.5" />
        )}
      </button>
    </div>
  );
}

function UploadAdminMemory({
  open,
  eventId,
  eventTitle,
  onClose,
}: {
  open: boolean;
  eventId: string;
  eventTitle: string;
  onClose: () => void;
}) {
  const { mutateAsync: createMemory, isPending: creating } =
    useCreateEventMemory();
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const preview = useMemo(
    () => (file ? URL.createObjectURL(file) : null),
    [file],
  );

  // Revoke the blob URL so every file selection doesn't leak memory for the
  // whole session.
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
        name: null,
      });
      setFile(null);
      setCaption("");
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
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Add memory to ${eventTitle}`}
      className={cn("mt-3 rounded-lg border border-white/10 bg-background p-4", !open && "hidden")}
    >
      <div className="mb-3 flex items-center justify-between">
        <p className="text-sm font-semibold">Add memory — {eventTitle}</p>
        <button
          type="button"
          aria-label="Close"
          className="grid size-7 place-items-center rounded-full text-muted transition-colors hover:bg-surface-light hover:text-white"
          onClick={onClose}
        >
          <X className="size-4" />
        </button>
      </div>
      <form onSubmit={handleSubmit} className="space-y-3">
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
                  className="max-h-48 w-full object-contain"
                />
              ) : (
                <img
                  src={preview ?? undefined}
                  alt="Selected memory preview"
                  className="mx-auto max-h-48 w-auto"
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
              className="group flex w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-white/15 bg-surface/40 py-8 text-sm text-muted transition-colors hover:border-rating/60 hover:text-text"
            >
              <span className="grid size-10 place-items-center rounded-full border border-rating/30 bg-rating/10 text-rating">
                <ImageIcon className="size-4" />
              </span>
              Choose a photo or video
              <span className="text-xs text-muted/70">
                JPEG/PNG/WebP/GIF up to 5 MB · MP4/WebM/MOV up to 200 MB
              </span>
            </button>
          )}
        </div>

        <div>
          <label
            className="mb-1.5 block text-sm font-medium"
            htmlFor="adm-mem-caption"
          >
            Caption <span className="text-muted">(optional)</span>
          </label>
          <Input
            id="adm-mem-caption"
            placeholder="What's happening in this memory?"
            value={caption}
            maxLength={300}
            onChange={(e) => setCaption(e.target.value)}
          />
        </div>

        {notice && <p className="text-sm text-emerald-400">{notice}</p>}
        {error && <p className="text-sm text-accent">{error}</p>}

        <div className="flex justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={uploading || !file}>
            {creating ? "Saving…" : "Save memory"}
          </Button>
        </div>
      </form>
    </div>
  );
}
