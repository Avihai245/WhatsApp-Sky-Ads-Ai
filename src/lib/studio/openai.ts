import { createHash } from 'node:crypto';
import { getPlatformSetting, setPlatformSetting } from '@/lib/platform/settings';
import type { Problem, Quality, Shape } from './prices';

// Of the two GPT Image 2.6 models, the one that answers well within the 60
// seconds our host gives a request. Sunburst can take longer than that.
export const IMAGE_MODEL = 'gpt-image-2.6-flare';

const API = 'https://api.openai.com/v1';
const SETTING = 'openai';
/** Leaves time to store the picture before the host stops the request. */
const TIMEOUT_MS = 48_000;

const SIZES: Record<Shape, string> = {
  square: '1024x1024',
  tall: '864x1536',
  wide: '1536x864',
};
const QUALITY: Record<Quality, string> = { fast: 'low', standard: 'high', best: 'xhigh' };

/** OpenAI's list prices, in micros for a token. */
const TOKEN_MICROS = { text: 5, image: 8, output: 30 };

interface OpenAiConnection {
  key: string;
  connectedAt: string;
}

export const openAiConnection = () => getPlatformSetting<OpenAiConnection>(SETTING);

export type KeyProblem = 'not_a_key' | 'key_wrong' | 'no_permission' | 'no_model' | 'failed';

/** Checks that the key can see the model, and keeps it. Null when it worked. */
export async function connectOpenAi(key: string): Promise<KeyProblem | null> {
  if (!/^sk-[\w-]{20,}$/.test(key)) return 'not_a_key';
  const res = await fetch(`${API}/models/${IMAGE_MODEL}`, {
    headers: { authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  if (!res) return 'failed';
  if (res.status === 401) return 'key_wrong';
  if (res.status === 403) return 'no_permission';
  if (res.status === 404) return 'no_model';
  if (!res.ok) return 'failed';
  await setPlatformSetting(SETTING, { key, connectedAt: new Date().toISOString() });
  return null;
}

export const disconnectOpenAi = () => setPlatformSetting(SETTING, null);

export class ImageError extends Error {
  constructor(
    readonly problem: Problem,
    detail: string,
  ) {
    super(detail);
    this.name = 'ImageError';
  }
}

function problemOf(status: number, code: string | undefined): Problem {
  if (code === 'moderation_blocked' || code === 'content_policy_violation') return 'refused';
  // Out of money, a bad key or an organization that is not verified: ours to fix.
  if (status === 401 || status === 403 || code === 'insufficient_quota' || code === 'billing_hard_limit_reached') {
    return 'setup';
  }
  return status === 429 || status === 503 ? 'busy' : 'failed';
}

export interface ImageOrder {
  prompt: string;
  shape: Shape;
  quality: Quality;
  /** The picture to start from. */
  source: Blob | null;
  userId: string;
}

export async function createImage(
  key: string,
  { prompt, shape, quality, source, userId }: ImageOrder,
): Promise<{ image: Buffer; costMicros: number }> {
  const fields = {
    model: IMAGE_MODEL,
    prompt,
    size: SIZES[shape],
    quality: QUALITY[quality],
    // WhatsApp shows JPEG and PNG only, up to 5 MB.
    output_format: 'jpeg',
    output_compression: '90',
    safety_identifier: createHash('sha256').update(userId).digest('hex'),
  };
  let request: { body: BodyInit; headers: Record<string, string> };
  if (source) {
    const body = new FormData();
    for (const [name, value] of Object.entries(fields)) body.append(name, value);
    body.append('image', source, `source.${source.type.split('/')[1]}`);
    request = { body, headers: {} };
  } else {
    request = {
      body: JSON.stringify({ ...fields, output_compression: 90 }),
      headers: { 'content-type': 'application/json' },
    };
  }

  let res: Response;
  let answer: {
    data?: { b64_json?: string }[];
    usage?: {
      input_tokens?: number;
      output_tokens?: number;
      input_tokens_details?: { image_tokens?: number };
    };
    error?: { code?: string; message?: string };
  } | null;
  try {
    res = await fetch(`${API}/images/${source ? 'edits' : 'generations'}`, {
      method: 'POST',
      headers: { authorization: `Bearer ${key}`, ...request.headers },
      body: request.body,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    answer = await res.json();
  } catch (err) {
    const slow = err instanceof DOMException && err.name === 'TimeoutError';
    throw new ImageError(slow ? 'slow' : 'failed', String(err));
  }
  if (!res.ok) {
    const { code, message } = answer?.error ?? {};
    throw new ImageError(problemOf(res.status, code), `${res.status} ${code ?? ''} ${message ?? ''}`);
  }
  const encoded = answer?.data?.[0]?.b64_json;
  if (!encoded) throw new ImageError('failed', 'the answer held no picture');

  const { input_tokens: input = 0, output_tokens: output = 0, input_tokens_details } = answer?.usage ?? {};
  const fromImage = input_tokens_details?.image_tokens ?? 0;
  return {
    image: Buffer.from(encoded, 'base64'),
    costMicros:
      (input - fromImage) * TOKEN_MICROS.text + fromImage * TOKEN_MICROS.image + output * TOKEN_MICROS.output,
  };
}
