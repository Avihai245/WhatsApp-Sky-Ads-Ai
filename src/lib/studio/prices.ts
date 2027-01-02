// What we publish about the image studio. The database charges from its own
// tables (`credit_packs`, `image_prices`, migration 084);
// tests/isolation/studio checks that both say the same.

export const QUALITIES = ['fast', 'standard', 'best'] as const;
export type Quality = (typeof QUALITIES)[number];

/** Credits for one picture. */
export const IMAGE_CREDITS: Record<Quality, number> = { fast: 1, standard: 2, best: 4 };
/** Added when the picture starts from another one. */
export const SOURCE_CREDITS = 1;

export const imageCredits = (quality: Quality, fromPicture: boolean): number =>
  IMAGE_CREDITS[quality] + (fromPicture ? SOURCE_CREDITS : 0);

/** Bought from the message balance. */
export const CREDIT_PACKS = [
  { credits: 100, cents: 900 },
  { credits: 300, cents: 2_400 },
  { credits: 1_000, cents: 7_000 },
] as const;

export const WELCOME_CREDITS = 5;

export const SHAPES = ['square', 'tall', 'wide'] as const;
export type Shape = (typeof SHAPES)[number];

export const PROMPT_MAX = 2_000;

/** Why a picture was not made. Its credits were returned. */
export const PROBLEMS = ['refused', 'slow', 'busy', 'setup', 'failed'] as const;
export type Problem = (typeof PROBLEMS)[number];

export interface StudioImage {
  id: string;
  created_by: string | null;
  prompt: string;
  shape: Shape;
  quality: Quality;
  from_picture: boolean;
  credits: number;
  status: 'working' | 'ready' | 'failed';
  problem: Problem | null;
  media_url: string | null;
  created_at: string;
}
export const IMAGE_COLUMNS =
  'id, created_by, prompt, shape, quality, from_picture, credits, status, problem, media_url, created_at';
