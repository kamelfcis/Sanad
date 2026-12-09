const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const YOUTUBE_HOSTS = ['youtube.com', 'www.youtube.com', 'm.youtube.com'];
const EMBED_HOSTS = ['youtube-nocookie.com', 'www.youtube-nocookie.com'];

export function isYouTubeVideoId(value: unknown): value is string {
  return typeof value === 'string' && VIDEO_ID.test(value);
}

export function getYouTubeVideoId(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }

  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;

  let candidate: string | null = null;
  if (url.hostname === 'youtu.be') {
    candidate = /^\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (YOUTUBE_HOSTS.includes(url.hostname)) {
    candidate = url.pathname === '/watch'
      ? url.searchParams.get('v')
      : /^\/(?:embed|shorts|live)\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  } else if (EMBED_HOSTS.includes(url.hostname)) {
    candidate = /^\/embed\/([^/]+)\/?$/.exec(url.pathname)?.[1] ?? null;
  }

  return isYouTubeVideoId(candidate) ? candidate : null;
}

export function youTubeWatchUrl(videoId: string) {
  return `https://www.youtube.com/watch?v=${videoId}`;
}
