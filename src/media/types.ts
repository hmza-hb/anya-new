export const MEDIA_CATEGORIES = [
  'voice',
  'cute',
  'greeting',
  'laughter',
  'music',
  'dance',
  'effect',
] as const;

export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export type ProceduralKind = 'cute' | 'laugh' | 'greeting' | 'effect';

export type MediaAsset = {
  id: string;
  category: MediaCategory;
  title: string;
  src: string;
  volume: number;
  loop: boolean;
  tags: string[];
  durationHintMs: number;
  fallback?: ProceduralKind;
};

export type RemoteMedia = {
  assetId: string;
  category: MediaCategory;
  title: string;
  storagePath: string;
};
