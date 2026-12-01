import { supabase } from '../lib/supabaseClient';
import { OutOfCreditsError } from './openai';

export interface ImageAnalysisResult {
  prompt: string;
  /** Authoritative balance after the server reserved one credit. */
  creditsRemaining: number | null;
}

export type AnalysisTarget = 'midjourney' | 'universal' | 'chatgpt' | 'nano-banana' | 'flux' | 'stable-diffusion' | 'video';

export interface AnalyzeOptions {
  /** Which AI model the reverse-engineered prompt should be written for. Defaults to Midjourney. */
  target?: AnalysisTarget;
  /** 'video' when the image is a grid of frames sampled from a video clip. */
  source?: 'image' | 'video';
}

export async function uploadAndAnalyzeImage(file: File, options: AnalyzeOptions = {}): Promise<ImageAnalysisResult> {
  const { data: { session }, error: authError } = await supabase.auth.getSession();
  if (authError || !session) {
    throw new Error('You must be logged in to upload images');
  }

  if (file.size > 20 * 1024 * 1024) {
    throw new Error('Image size must be less than 20MB');
  }

  if (!file.type.startsWith('image/')) {
    throw new Error('File must be an image');
  }

  // Upload into a per-user folder — storage RLS only allows
  // <auth.uid()>/... inside the bucket.
  const fileName = `${session.user.id}/${Date.now()}-${file.name}`;
  const { error: uploadError } = await supabase.storage
    .from('inspiration-images')
    .upload(fileName, file, { cacheControl: '3600', upsert: false });

  if (uploadError) {
    throw new Error(`Failed to upload image to storage: ${uploadError.message}`);
  }

  const { data: { publicUrl } } = supabase.storage
    .from('inspiration-images')
    .getPublicUrl(fileName);

  const res = await fetch('/api/analyze-image', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({ imageUrl: publicUrl, target: options.target, source: options.source }),
  });

  const data = await res.json();
  if (res.status === 402) throw new OutOfCreditsError();
  if (!res.ok) {
    throw new Error(data.error || 'Failed to analyze image');
  }

  return {
    prompt: data.prompt,
    creditsRemaining: typeof data.creditsRemaining === 'number' ? data.creditsRemaining : null,
  };
}
