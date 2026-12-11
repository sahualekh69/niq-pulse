import { auth } from './firebase';

export const NIQ_MEDIA_PRESETS = [
  {
    id: 'arch',
    label: 'Golden Brutalism',
    url: '/src/assets/images/niq_feed_architecture_1796880246695.jpg',
    mediaType: 'image' as const,
    category: 'Design',
  },
  {
    id: 'coffee',
    label: 'Morning Ritual',
    url: '/src/assets/images/niq_feed_coffee_1796880248289.jpg',
    mediaType: 'image' as const,
    category: 'Lifestyle',
  },
  {
    id: 'street',
    label: 'Shibuya Dusk',
    url: '/src/assets/images/niq_feed_streetstyle_1796880251076.jpg',
    mediaType: 'image' as const,
    category: 'Photography',
  },
  {
    id: 'studio',
    label: 'Analog Studio',
    url: '/src/assets/images/niq_feed_studio_1796880249363.jpg',
    mediaType: 'image' as const,
    category: 'Music',
  },
];

export const NIQ_REEL_PRESETS = [
  {
    id: 'reel_tokyo',
    label: 'Shibuya Rain Motion',
    videoUrl: '/reels/reel_tokyo_dusk.mp4',
    posterUrl: '/src/assets/images/niq_feed_streetstyle_1796880251076.jpg',
    audioTrack: 'Midnight Rain · Analog Mix',
  },
  {
    id: 'reel_brutalism',
    label: 'Golden Concrete',
    videoUrl: '/reels/reel_golden_brutalism.mp4',
    posterUrl: '/src/assets/images/niq_feed_architecture_1796880246695.jpg',
    audioTrack: 'Solstice Echoes · Live Synth',
  },
];

export const NIQ_AVATAR_PRESETS = [
  '/src/assets/images/niq_avatar_creator_one_1796880249870.jpg',
  '/src/assets/images/niq_avatar_creator_two_1796880249428.jpg',
];

export function sanitizeMediaUrl(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

export function extractYouTubeVideoId(url: string): string | null {
  const trimmed = (url || '').trim();
  if (!trimmed) return null;
  if (/^[a-zA-Z0-9_-]{11}$/.test(trimmed)) return trimmed;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.replace(/^www\./, '');
    if (host === 'youtu.be') {
      const seg = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
    }
    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      if (parsed.pathname.startsWith('/shorts/') || parsed.pathname.startsWith('/embed/')) {
        const seg = parsed.pathname.split('/')[2] || '';
        return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : null;
      }
      const v = parsed.searchParams.get('v') || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(v) ? v : null;
    }
  } catch {
    return null;
  }
  return null;
}

export function getYouTubeEmbedUrl(videoId: string): string {
  return `https://www.youtube.com/embed/${encodeURIComponent(videoId)}?playsinline=1&rel=0&modestbranding=1&loop=1&playlist=${encodeURIComponent(videoId)}`;
}

export async function uploadMediaFile(
  file: File
): Promise<{ url: string; mediaType: 'image' | 'video' }> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('Please sign in before uploading media.');
  }
  const token = await currentUser.getIdToken();
  const formData = new FormData();
  formData.append('file', file);

  const response = await fetch('/api/media/upload', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
    },
    body: formData,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(payload.error || 'Media upload failed');
  }

  return (await response.json()) as { url: string; mediaType: 'image' | 'video' };
}

export function formatCompactNumber(num: number): string {
  if (!Number.isFinite(num) || num < 0) return '0';
  if (num < 1000) return String(Math.floor(num));
  if (num < 1_000_000) {
    const val = num / 1000;
    return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')}K`;
  }
  const val = num / 1_000_000;
  return `${val >= 100 ? val.toFixed(0) : val.toFixed(1).replace(/\.0$/, '')}M`;
}

export function formatRelativeTime(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  const sec = Math.floor(diff / 1000);
  if (sec < 60) return 'now';
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h`;
  const days = Math.floor(hr / 24);
  if (days < 7) return `${days}d`;
  return `${Math.floor(days / 7)}w`;
}
