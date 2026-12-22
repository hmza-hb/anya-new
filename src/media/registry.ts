import type { MediaAsset, MediaCategory } from './types';

export const MEDIA_LIBRARY: readonly MediaAsset[] = [
  {
    id: 'cute.chime',
    category: 'cute',
    title: 'Soft chime',
    src: '/media/cute/chime.webm',
    volume: 0.32,
    loop: false,
    tags: ['idle', 'attention'],
    durationHintMs: 700,
    fallback: 'cute',
  },
  {
    id: 'cute.hum',
    category: 'cute',
    title: 'Little hum',
    src: '/media/cute/hum.webm',
    volume: 0.28,
    loop: false,
    tags: ['idle'],
    durationHintMs: 900,
    fallback: 'cute',
  },
  {
    id: 'greeting.hello',
    category: 'greeting',
    title: 'Hello',
    src: '/media/greetings/hello.webm',
    volume: 0.4,
    loop: false,
    tags: ['wake'],
    durationHintMs: 1200,
    fallback: 'greeting',
  },
  {
    id: 'laughter.giggle',
    category: 'laughter',
    title: 'Giggle',
    src: '/media/laughter/giggle.webm',
    volume: 0.36,
    loop: false,
    tags: ['happy'],
    durationHintMs: 1000,
    fallback: 'laugh',
  },
  {
    id: 'effect.pop',
    category: 'effect',
    title: 'Pop',
    src: '/media/effects/pop.webm',
    volume: 0.3,
    loop: false,
    tags: ['ui'],
    durationHintMs: 280,
    fallback: 'effect',
  },
  {
    id: 'effect.notice',
    category: 'effect',
    title: 'Notice',
    src: '/media/effects/notice.webm',
    volume: 0.3,
    loop: false,
    tags: ['attention'],
    durationHintMs: 500,
    fallback: 'effect',
  },
  {
    id: 'voice.acknowledge',
    category: 'voice',
    title: 'Acknowledge',
    src: '/media/voice/acknowledge.webm',
    volume: 0.42,
    loop: false,
    tags: ['voice'],
    durationHintMs: 800,
    fallback: 'greeting',
  },
  {
    id: 'music.soft',
    category: 'music',
    title: 'Soft music',
    src: '/media/music/soft.webm',
    volume: 0.22,
    loop: true,
    tags: ['scheduled', 'dance'],
    durationHintMs: 12000,
  },
  {
    id: 'dance.soft',
    category: 'dance',
    title: 'Soft dance',
    src: '/media/dance/soft.webm',
    volume: 0.26,
    loop: true,
    tags: ['dance'],
    durationHintMs: 12000,
  },
];

const byId = new Map(MEDIA_LIBRARY.map((asset) => [asset.id, asset]));

export function getAsset(id: string): MediaAsset | undefined {
  return byId.get(id);
}

export function assetsIn(category: MediaCategory): MediaAsset[] {
  return MEDIA_LIBRARY.filter((asset) => asset.category === category);
}

export function pickRandom(
  category: MediaCategory,
  random: () => number = Math.random,
  tags?: readonly string[],
): MediaAsset | undefined {
  const pool = assetsIn(category).filter((asset) =>
    tags && tags.length > 0 ? asset.tags.some((tag) => tags.includes(tag)) : true,
  );
  if (pool.length === 0) return undefined;
  const index = Math.min(pool.length - 1, Math.floor(random() * pool.length));
  return pool[index];
}

export function isMusicCategory(category: MediaCategory): boolean {
  return category === 'music' || category === 'dance';
}
