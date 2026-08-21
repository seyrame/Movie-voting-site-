import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { CheckCircle2, Film, Search, XCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Modal } from "@/components/ui/Modal";
import { Textarea } from "@/components/ui/Textarea";
import { useAppStore } from "@/store/useAppStore";
import { useCreateRecommendation, useSearchMovies } from "@/hooks/useCineVote";
import { cinevoteApi, getAdminKey, type SearchResult } from "@/services/cinevote";

const schema = z.object({
  movieTitle: z.string().min(1, "Movie title is required"),
  name: z.string().min(2, "Your name is required"),
  department: z.string().min(2, "Department is required"),
  reason: z.string().max(280, "Keep it under 280 characters").optional(),
});

type FormValues = z.infer<typeof schema>;

export function Recommend() {
  const { isRecommendModalOpen, closeRecommendModal } = useAppStore();
  const { mutateAsync, isPending } = useCreateRecommendation();
  // Media (poster/clip) uploads are admin-only — visitors can still fill in
  // the fields, but the upload inputs only appear for the organizer, so a
  // non-admin isn't shown a broken file picker. The admin key lives in
  // sessionStorage (browser-only); resolve it after mount so the server-
  // rendered HTML and the hydrated client agree (no hydration mismatch).
  const [isAdmin, setIsAdmin] = useState(false);
  useEffect(() => {
    try {
      setIsAdmin(Boolean(getAdminKey()));
    } catch {
      setIsAdmin(false);
    }
  }, []);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeType, setNoticeType] = useState<"info" | "error">("info");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SearchResult | null>(null);
  const [showDropdown, setShowDropdown] = useState(false);
  // "tmdb" = search & pick a known movie; "custom" = submit your own work with
  // an uploaded poster and/or clip (student films, etc. that aren't on TMDb).
  const [mode, setMode] = useState<"tmdb" | "custom">("tmdb");
  const [posterUrl, setPosterUrl] = useState<string | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Auto-closes the modal shortly after a successful submission.
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Guards against out-of-order responses: only the search belonging to the
  // latest input may apply its results.
  const pendingQueryRef = useRef("");
  const { mutateAsync: searchMovies } = useSearchMovies();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const movieTitle = watch("movieTitle");

  useEffect(() => {
    if (!isRecommendModalOpen) {
      if (closeTimer.current) clearTimeout(closeTimer.current);
      setResults([]);
      setSelected(null);
      setShowDropdown(false);
      setSearchError(null);
      setNotice(null);
      setSearching(false);
      pendingQueryRef.current = "";
      setMode("tmdb");
      setPosterUrl(null);
      setVideoUrl(null);
      setUploadError(null);
      reset();
      return;
    }
  }, [isRecommendModalOpen, reset]);

  // Clear the pending auto-close if this unmounts (e.g. switching to admin view).
  useEffect(
    () => () => {
      if (closeTimer.current) clearTimeout(closeTimer.current);
    },
    [],
  );

  useEffect(() => {
    // Search only applies in TMDb mode; switching to custom clears the picker.
    if (mode !== "tmdb") {
      setResults([]);
      setSelected(null);
      setShowDropdown(false);
      setSearchError(null);
      setSearching(false);
      if (searchTimer.current) clearTimeout(searchTimer.current);
      return;
    }

    const query = movieTitle?.trim() ?? "";
    // Any in-flight search belongs to the previous input — mark it stale.
    pendingQueryRef.current = "";
    if (searchTimer.current) clearTimeout(searchTimer.current);

    if (selected && query !== selected.title) {
      setSelected(null);
      return;
    }

    if (selected) {
      setShowDropdown(false);
      setSearching(false);
      return;
    }

    if (!query || query.length < 2) {
      setResults([]);
      setShowDropdown(false);
      setSearchError(null);
      setSearching(false);
      return;
    }

    searchTimer.current = setTimeout(async () => {
      pendingQueryRef.current = query;
      setSearching(true);
      setSearchError(null);
      try {
        const found = await searchMovies(query);
        if (pendingQueryRef.current !== query) return;
        setResults(found);
        setShowDropdown(found.length > 0);
        if (found.length === 0) {
          setSearchError(
            "No movies found — check the spelling or submit the title as-is.",
          );
        }
      } catch {
        if (pendingQueryRef.current !== query) return;
        setResults([]);
        setShowDropdown(false);
        setSearchError(
          "Movie search is unavailable. Make sure the backend is running and the TMDb API key is set.",
        );
      } finally {
        if (pendingQueryRef.current === query) setSearching(false);
      }
    }, 350);

    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [movieTitle, selected, searchMovies, mode]);

  const onPick = (item: SearchResult) => {
    setSelected(item);
    setValue("movieTitle", item.title, { shouldValidate: true });
    setShowDropdown(false);
  };

  const handleUpload = async (
    file: File | undefined,
    kind: "image" | "video",
  ) => {
    if (!file) return;
    setUploading(true);
    setUploadError(null);
    try {
      const url = await cinevoteApi.uploadFile(file);
      if (kind === "image") setPosterUrl(url);
      else setVideoUrl(url);
    } catch (err) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Upload failed. Check that the backend is running.",
      );
    } finally {
      setUploading(false);
    }
  };

  const onSubmit = async (values: FormValues) => {
    setNotice(null);
    try {
      await mutateAsync({
        tmdbId: mode === "tmdb" ? (selected?.tmdbId ?? null) : null,
        movieTitle: values.movieTitle,
        name: values.name,
        department: values.department,
        reason: values.reason || null,
        posterUrl: mode === "custom" ? posterUrl : null,
        videoUrl: mode === "custom" ? videoUrl : null,
      });
      // Confirm receipt, then close on its own shortly after — the submitter
      // sees the success message without the modal lingering open.
      reset();
      setSelected(null);
      setResults([]);
      setPosterUrl(null);
      setVideoUrl(null);
      setNoticeType("info");
      setNotice(
        "Thanks! Your recommendation has been submitted for the next Movie Night.",
      );
      if (closeTimer.current) clearTimeout(closeTimer.current);
      closeTimer.current = setTimeout(() => closeRecommendModal(), 1800);
    } catch (err) {
      setNoticeType("error");
      const message =
        err instanceof Error
          ? err.message
          : "Could not submit. The backend may be offline.";
      setNotice(message);
    }
  };

  return (
    <>
      <section
        id="recommend"
        className="mx-auto max-w-screen-2xl px-4 py-16 sm:px-6"
      >
        <div className="flex flex-col items-start justify-between gap-6 rounded-card border border-white/5 bg-surface/60 p-6 sm:flex-row sm:items-center sm:p-8">
          <div className="max-w-xl">
            <h2 className="font-display text-2xl font-bold sm:text-3xl">
              Recommend for the next Movie Night
            </h2>
            <p className="mt-2 text-muted">
              Suggest a movie for the next event. Add your name and department
              so everyone knows who to thank.
            </p>
          </div>
          <Button
            size="lg"
            onClick={useAppStore.getState().openRecommendModal}
            className="w-full sm:w-auto sm:shrink-0"
          >
            <Film className="size-5" />
            Recommend a Movie
          </Button>
        </div>
      </section>

      <Modal
        open={isRecommendModalOpen}
        onClose={closeRecommendModal}
        title="Recommend a Movie"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-1 rounded-lg border border-white/10 bg-background p-1">
            <button
              type="button"
              onClick={() => setMode("tmdb")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === "tmdb"
                  ? "bg-accent text-white"
                  : "text-muted hover:text-text"
              }`}
            >
              Find on TMDb
            </button>
            <button
              type="button"
              onClick={() => setMode("custom")}
              className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                mode === "custom"
                  ? "bg-accent text-white"
                  : "text-muted hover:text-text"
              }`}
            >
              My own movie
            </button>
          </div>

          <div>
            <label
              className="mb-1.5 block text-sm font-medium"
              htmlFor="movieTitle"
            >
              Movie Title
            </label>
            <div className="relative">
              {mode === "tmdb" && (
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
              )}
              <Input
                id="movieTitle"
                placeholder={
                  mode === "tmdb"
                    ? "e.g. Interstellar"
                    : "e.g. Our Student Film 2026"
                }
                autoComplete="off"
                className={mode === "tmdb" ? "pl-9" : undefined}
                error={errors.movieTitle?.message}
                {...register("movieTitle")}
              />
              {searching && (
                <span className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-pulse rounded-full border-2 border-rating border-t-transparent" />
              )}
              {showDropdown && results.length > 0 && (
                <ul className="absolute z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-card border border-white/10 bg-surface shadow-xl">
                  {results.map((item) => (
                    <li key={item.tmdbId}>
                      <button
                        type="button"
                        onClick={() => onPick(item)}
                        className="flex w-full items-center gap-3 px-3 py-2 text-left transition-colors hover:bg-surface-light"
                      >
                        {item.posterUrl ? (
                          <img
                            src={item.posterUrl}
                            alt=""
                            className="size-10 shrink-0 rounded object-cover"
                          />
                        ) : (
                          <span className="grid size-10 shrink-0 place-items-center rounded bg-surface-light text-muted">
                            <Film className="size-4" />
                          </span>
                        )}
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-medium">
                            {item.title}
                          </span>
                          {item.genre && (
                            <span className="block truncate text-xs text-muted">
                              {item.genre}
                            </span>
                          )}
                          {typeof item.rating === "number" && (
                            <span className="block truncate text-xs text-muted">
                              {item.rating.toFixed(1)}★
                            </span>
                          )}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {searchError && (
              <p className="mt-1 text-xs text-accent">{searchError}</p>
            )}
            {selected && (
              <p className="mt-1 text-xs text-emerald-400">
                Selected: {selected.title}
              </p>
            )}
            {errors.movieTitle && (
              <p className="mt-1 text-xs text-accent">
                {errors.movieTitle.message}
              </p>
            )}
          </div>

          {mode === "custom" && isAdmin && (
            <div className="space-y-3 rounded-lg border border-white/5 bg-background/60 p-3">
              <p className="text-xs font-medium uppercase tracking-wider text-muted">
                Attach your work <span className="normal-case">(optional)</span>
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Poster image
                  </span>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    disabled={uploading}
                    onChange={(e) =>
                      void handleUpload(e.target.files?.[0], "image")
                    }
                    className="block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface-light file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-text"
                  />
                  {posterUrl && (
                    <img
                      src={posterUrl}
                      alt="Uploaded poster preview"
                      className="mt-2 aspect-[2/3] h-32 rounded-md object-cover"
                    />
                  )}
                </label>
                <label className="block">
                  <span className="mb-1.5 block text-sm font-medium">
                    Video / clip
                  </span>
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime"
                    disabled={uploading}
                    onChange={(e) =>
                      void handleUpload(e.target.files?.[0], "video")
                    }
                    className="block w-full text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-surface-light file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-text"
                  />
                  {videoUrl && (
                    <video
                      src={videoUrl}
                      controls
                      preload="metadata"
                      className="mt-2 aspect-video w-full rounded-md bg-black"
                    />
                  )}
                </label>
              </div>
              {uploading && (
                <p className="text-xs text-muted">Uploading…</p>
              )}
              {uploadError && (
                <p className="text-xs text-accent">{uploadError}</p>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                className="mb-1.5 block text-sm font-medium"
                htmlFor="name"
              >
                Your Name
              </label>
              <Input
                id="name"
                placeholder="e.g. Seyram"
                error={errors.name?.message}
                {...register("name")}
              />
              {errors.name && (
                <p className="mt-1 text-xs text-accent">
                  {errors.name.message}
                </p>
              )}
            </div>
            <div>
              <label
                className="mb-1.5 block text-sm font-medium"
                htmlFor="department"
              >
                Department
              </label>
              <Input
                id="department"
                placeholder="e.g. Information Technology"
                error={errors.department?.message}
                {...register("department")}
              />
              {errors.department && (
                <p className="mt-1 text-xs text-accent">
                  {errors.department.message}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              className="mb-1.5 block text-sm font-medium"
              htmlFor="reason"
            >
              Why recommend it? <span className="text-muted">(optional)</span>
            </label>
            <Textarea
              id="reason"
              rows={3}
              placeholder="Tell everyone why this deserves to win…"
              error={errors.reason?.message}
              {...register("reason")}
            />
          </div>

          {notice && (
            <div
              role="status"
              className={`flex items-start gap-2 rounded-lg border p-3 text-sm ${
                noticeType === "error"
                  ? "border-accent/40 bg-accent/10 text-accent"
                  : "border-white/10 bg-background/60 text-muted"
              }`}
            >
              {noticeType === "error" ? (
                <XCircle className="mt-0.5 size-4 shrink-0 text-accent" />
              ) : (
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-rating" />
              )}
              <span>{notice}</span>
            </div>
          )}

          <Button
            type="submit"
            className="w-full"
            disabled={isPending || uploading}
          >
            {isPending || uploading ? "Submitting…" : "Submit Recommendation"}
          </Button>
        </form>
      </Modal>
    </>
  );
}
