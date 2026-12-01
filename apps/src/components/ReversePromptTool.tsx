import React, { useEffect, useRef, useState } from 'react';
import { Upload, Copy, Check, Image as ImageIcon, Film } from 'lucide-react';
import SEO from '../components/SEO';
import { supabase } from '../lib/supabaseClient';
import type { Session } from '@supabase/supabase-js';
import { useCredits } from '../hooks/useCredits';
import { AuthModal } from '../components/AuthModal';
import { useAuthNudge } from '../hooks/useAuthNudge';
import { OutOfCreditsError } from '../services/openai';
import { ensureSession } from '../lib/session';
import { uploadAndAnalyzeImage, type AnalysisTarget } from '../services/imageAnalysis';

interface Props {
  mode: 'image' | 'video';
  seoTitle: string;
  seoDescription: string;
}

const IMAGE_TARGETS: { value: AnalysisTarget; label: string }[] = [
  { value: 'universal', label: 'Any AI model' },
  { value: 'midjourney', label: 'Midjourney' },
  { value: 'chatgpt', label: 'ChatGPT / GPT Image' },
  { value: 'nano-banana', label: 'Nano Banana (Gemini)' },
  { value: 'flux', label: 'Flux' },
  { value: 'stable-diffusion', label: 'Stable Diffusion' },
];

const FRAME_COUNT = 4;
const FRAME_WIDTH = 640;

/** Samples FRAME_COUNT frames evenly across a video and packs them into one 2x2 JPEG grid. */
async function videoToFrameGrid(file: File): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error('This video format could not be read by your browser. Try an MP4 or WebM file.'));
    });
    const duration = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const scale = FRAME_WIDTH / (video.videoWidth || FRAME_WIDTH);
    const fw = FRAME_WIDTH;
    const fh = Math.round((video.videoHeight || FRAME_WIDTH * 0.5625) * scale);
    const canvas = document.createElement('canvas');
    canvas.width = fw * 2;
    canvas.height = fh * 2;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not process video frames');

    for (let i = 0; i < FRAME_COUNT; i++) {
      const t = duration * ((i + 0.5) / FRAME_COUNT);
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error('Could not read video frames'));
        video.currentTime = Math.min(t, Math.max(duration - 0.05, 0));
      });
      ctx.drawImage(video, (i % 2) * fw, Math.floor(i / 2) * fh, fw, fh);
    }

    const blob: Blob = await new Promise((resolve, reject) =>
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not encode frames'))), 'image/jpeg', 0.85),
    );
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}-frames.jpg`, { type: 'image/jpeg' });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export default function ReversePromptTool({ mode, seoTitle, seoDescription }: Props) {
  const [target, setTarget] = useState<AnalysisTarget>(mode === 'video' ? 'video' : 'universal');
  const [preview, setPreview] = useState<string | null>(null);
  const [output, setOutput] = useState('');
  const [copied, setCopied] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [limitMessage, setLimitMessage] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { isOpen: isAuthModalOpen, variant: authVariant, openAuthModal, closeAuthModal, needsSignIn } = useAuthNudge(session);
  const { credits, plan, setCredits } = useCredits(session?.user ?? null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => setSession(s));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => {
      setSession(s);
      if (s) closeAuthModal();
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function showLimit(msg: string) {
    setLimitMessage(msg);
    setTimeout(() => setLimitMessage(null), 5000);
  }

  function outOfCredits() {
    if (needsSignIn) openAuthModal('limit');
    else showLimit(plan === 'free'
      ? "You've used your 3 free generations for today. They reset tomorrow."
      : "You've used all your credits for this month. They reset on the 1st.");
  }

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    const isVideo = file.type.startsWith('video/');
    if (mode === 'image' && !file.type.startsWith('image/')) { showLimit('Please upload an image (JPG, PNG, WebP).'); return; }
    if (mode === 'video' && !isVideo) { showLimit('Please upload a video (MP4, WebM, MOV).'); return; }

    setIsAnalyzing(true);
    setOutput('');
    try {
      if (!await ensureSession()) { openAuthModal(); return; }
      if (credits === 0) { outOfCredits(); return; }

      const imageFile = isVideo ? await videoToFrameGrid(file) : file;
      setPreview(URL.createObjectURL(imageFile));
      const result = await uploadAndAnalyzeImage(imageFile, { target, source: isVideo ? 'video' : 'image' });
      if (result.creditsRemaining !== null) setCredits(result.creditsRemaining);
      setOutput(result.prompt);
    } catch (err) {
      if (err instanceof OutOfCreditsError) outOfCredits();
      else showLimit(err instanceof Error ? err.message : 'Analysis failed. Please try again.');
    } finally {
      setIsAnalyzing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const Icon = mode === 'video' ? Film : ImageIcon;

  return (
    <>
      <SEO title={seoTitle} description={seoDescription} />
      <div className="px-6 py-8 animate-fade-in">
        {mode === 'image' && (
          <div className="mb-4">
            <label className="block text-xs font-semibold text-[#6b6559] uppercase tracking-wider mb-2">Write the prompt for</label>
            <div className="flex flex-wrap gap-2">
              {IMAGE_TARGETS.map(t => (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => setTarget(t.value)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition-colors ${target === t.value ? 'bg-[#f0b429] border-[#1c1c1c] font-semibold text-[#1a1a1a]' : 'bg-white border-[#c8c0a8] text-[#6b6559] hover:border-[#f0b429]'}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          onClick={() => !isAnalyzing && inputRef.current?.click()}
          onDragOver={e => e.preventDefault()}
          onDrop={e => { e.preventDefault(); if (!isAnalyzing) handleFile(e.dataTransfer.files?.[0]); }}
          className="cursor-pointer w-full min-h-[200px] flex flex-col items-center justify-center gap-3 px-4 py-8 bg-white border-2 border-dashed border-[#c8c0a8] rounded-xl hover:border-[#f0b429] transition-colors mb-4"
        >
          {isAnalyzing ? (
            <>
              <div className="w-6 h-6 border-2 border-[#1a1a1a] border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-[#6b6559]">{mode === 'video' ? 'Reading frames and writing your prompt…' : 'Analyzing your image…'}</p>
            </>
          ) : preview ? (
            <img src={preview} alt="Uploaded preview" className="max-h-64 rounded-lg" />
          ) : (
            <>
              <Icon className="w-8 h-8 text-[#9a9080]" />
              <p className="text-sm font-semibold text-[#1a1a1a]">
                {mode === 'video' ? 'Drop a video clip here or click to upload' : 'Drop an image here or click to upload'}
              </p>
              <p className="text-xs text-[#9a9080]">
                {mode === 'video' ? 'MP4, WebM or MOV — we sample 4 frames in your browser; the video itself is never uploaded' : 'JPG, PNG or WebP up to 20MB'}
              </p>
            </>
          )}
          <input
            ref={inputRef}
            type="file"
            accept={mode === 'video' ? 'video/*' : 'image/*'}
            className="hidden"
            onChange={e => handleFile(e.target.files?.[0])}
          />
        </div>

        {limitMessage && (
          <div className="flex items-center gap-2 px-4 py-3 mb-3 bg-[#fff8e6] border border-[#f0b429] rounded-xl text-sm text-[#1a1a1a]">
            <span>⚠️</span>
            <span>{limitMessage}</span>
            {needsSignIn ? (
              <button onClick={() => openAuthModal('limit')} className="ml-auto font-semibold underline decoration-[#f0b429] underline-offset-2 hover:text-[#f0b429] whitespace-nowrap">Claim 7 free</button>
            ) : (
              <a href="/#pricing" className="ml-auto font-semibold underline decoration-[#f0b429] underline-offset-2 hover:text-[#f0b429] whitespace-nowrap">Upgrade</a>
            )}
          </div>
        )}

        <button
          onClick={() => inputRef.current?.click()}
          disabled={isAnalyzing}
          className="w-full py-4 bg-[#f0b429] border-2 border-[#1c1c1c] rounded-xl font-bold text-[#1a1a1a] text-base hover:brightness-95 transition-all disabled:opacity-40 mb-4 flex items-center justify-center gap-2"
        >
          <Upload className="w-4 h-4" />
          {mode === 'video' ? 'Upload Video' : 'Upload Image'}{credits !== null ? ` (${credits} left)` : ''}
        </button>

        {output && (
          <div className="border border-[#c8c0a8] rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-2 bg-[#e4dfc8] border-b border-[#c8c0a8]">
              <span className="text-xs font-semibold text-[#6b6559] uppercase tracking-wider">Your prompt</span>
              <button onClick={handleCopy} className="flex items-center gap-1.5 text-xs text-[#1a1a1a] hover:text-[#f0b429] transition-colors">
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <div className="px-4 py-4 bg-white font-mono text-xs text-[#1a1a1a] whitespace-pre-wrap leading-relaxed">{output}</div>
          </div>
        )}
      </div>
      <AuthModal isOpen={isAuthModalOpen} onClose={closeAuthModal} variant={authVariant} />
    </>
  );
}
