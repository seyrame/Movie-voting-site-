export const config = {
  // The API lives on the same Next.js origin (route handlers under
  // /api/v1). Override only when hosting the UI and API on separate origins
  // (then point this at your API origin, e.g. "https://api.example.com/api/v1").
  apiBaseUrl: process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1",
} as const;
