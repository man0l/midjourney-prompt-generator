import React, { useEffect, useState } from 'react';
import { Shuffle, Copy, Check, Lock, Unlock } from 'lucide-react';

type Part = 'subject' | 'action' | 'setting' | 'style' | 'twist';

const POOLS: Record<Part, string[]> = {
  subject: [
    'a retired astronaut', 'a fox wearing a scarf', 'a lighthouse keeper', 'a tiny dragon', 'a street musician',
    'an elderly witch', 'a robot gardener', 'a sleepy owl', 'a knight with no armor', 'a mermaid librarian',
    'a cat burglar (an actual cat)', 'a mushroom family', 'a teenage inventor', 'a giant tortoise', 'a ghost chef',
    'a deep-sea diver', 'a bee beekeeper', 'a snowman in summer', 'a samurai frog', 'a lonely cloud',
    'a pastry baker', 'a jellyfish', 'a desert nomad', 'a raccoon detective', 'a paper crane',
  ],
  action: [
    'reading a map upside down', 'carrying an enormous umbrella', 'planting a single seed', 'escaping through a window',
    'teaching a class', 'repairing a broken clock', 'dancing in the rain', 'hiding a secret letter', 'feeding a stray animal',
    'painting the night sky', 'waiting for a train', 'sharing an umbrella', 'climbing a staircase that never ends',
    'opening a mysterious box', 'flying a homemade kite', 'brewing a potion', 'fishing for stars', 'building a sandcastle',
  ],
  setting: [
    'on a rooftop at dusk', 'inside a snow globe', 'in a flooded city', 'at a night market', 'on the back of a whale',
    'in an abandoned greenhouse', 'in a candlelit library', 'on the moon', 'in a busy train station', 'under a giant mushroom',
    'in a cozy kitchen', 'at the bottom of the ocean', 'in a desert of glass', 'in a floating island village',
    'during a thunderstorm', 'in a forgotten amusement park', 'in a tiny apartment', 'at the edge of the world',
  ],
  style: [
    'ink and watercolor', 'flat vector illustration', 'charcoal sketch', 'Studio Ghibli-inspired', 'pixel art',
    'linocut print', 'gouache painting', 'children\'s book illustration', 'art nouveau', 'cyberpunk neon',
    'one continuous line', 'cross-hatching only', 'limited 3-color palette', 'chibi', 'ukiyo-e woodblock',
    'retro 1950s poster', 'pencil and colored pencil', 'isometric', 'surreal dreamscape', 'comic panel',
  ],
  twist: [
    'everything is made of food', 'drawn from a bird\'s-eye view', 'only one color is allowed', 'it is the last day on Earth',
    'gravity is reversed', 'everything is tiny', 'it is a reflection in a puddle', 'it is a memory fading away',
    'it is seen through a keyhole', 'the shadows tell a different story', 'it is drawn in under 10 minutes',
    'it is on a postage stamp', 'it is a movie poster', 'the scene is half day, half night', 'no twist — keep it simple',
  ],
};

const LABELS: Record<Part, string> = {
  subject: 'Subject', action: 'Action', setting: 'Setting', style: 'Style', twist: 'Twist',
};

const PARTS: Part[] = ['subject', 'action', 'setting', 'style', 'twist'];

function pick(arr: string[], avoid?: string) {
  if (arr.length < 2) return arr[0];
  let v = arr[Math.floor(Math.random() * arr.length)];
  while (v === avoid) v = arr[Math.floor(Math.random() * arr.length)];
  return v;
}

function roll(prev?: Record<Part, string>, locked?: Set<Part>): Record<Part, string> {
  const next = {} as Record<Part, string>;
  for (const p of PARTS) next[p] = prev && locked?.has(p) ? prev[p] : pick(POOLS[p], prev?.[p]);
  return next;
}

export default function ArtPromptRandomizer() {
  // Start empty to avoid a server/client hydration mismatch, then roll on mount.
  const [parts, setParts] = useState<Record<Part, string> | null>(null);
  const [locked, setLocked] = useState<Set<Part>>(new Set());
  const [useTwist, setUseTwist] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => { setParts(roll()); }, []);

  const text = parts
    ? `Draw ${parts.subject} ${parts.action} ${parts.setting}, in a ${parts.style} style${useTwist && parts.twist !== 'no twist — keep it simple' ? ` — twist: ${parts.twist}` : ''}.`
    : '';

  const toggleLock = (p: Part) => {
    setLocked(prev => {
      const n = new Set(prev);
      if (n.has(p)) n.delete(p); else n.add(p);
      return n;
    });
  };

  const copy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="px-6 py-8">
      <div className="bg-white border-2 border-[#1c1c1c] rounded-xl p-6 mb-4 min-h-[120px] flex items-center justify-center">
        <p className="text-xl md:text-2xl font-bold text-[#1a1a1a] text-center leading-snug">{text || '…'}</p>
      </div>

      {parts && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-2 mb-4">
          {PARTS.filter(p => useTwist || p !== 'twist').map(p => (
            <button
              key={p}
              type="button"
              onClick={() => toggleLock(p)}
              title={locked.has(p) ? 'Unlock to reroll this part' : 'Lock to keep this part'}
              className={`text-left px-3 py-2 rounded-lg border text-xs transition-colors ${locked.has(p) ? 'bg-[#fff8e6] border-[#f0b429]' : 'bg-white border-[#c8c0a8] hover:border-[#f0b429]'}`}
            >
              <span className="flex items-center gap-1 font-semibold text-[#6b6559] uppercase tracking-wider mb-1">
                {locked.has(p) ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}{LABELS[p]}
              </span>
              <span className="text-[#1a1a1a]">{parts[p]}</span>
            </button>
          ))}
        </div>
      )}

      <label className="flex items-center gap-2 mb-4 cursor-pointer select-none">
        <input type="checkbox" checked={useTwist} onChange={e => setUseTwist(e.target.checked)} className="w-4 h-4 accent-[#f0b429]" />
        <span className="text-sm text-[#1a1a1a]">Add a creative twist</span>
      </label>

      <div className="flex gap-2">
        <button
          onClick={() => setParts(prev => roll(prev ?? undefined, locked))}
          className="flex-1 py-4 bg-[#f0b429] border-2 border-[#1c1c1c] rounded-xl font-bold text-[#1a1a1a] text-base hover:brightness-95 transition-all flex items-center justify-center gap-2"
        >
          <Shuffle className="w-4 h-4" /> New Art Prompt
        </button>
        <button
          onClick={copy}
          disabled={!text}
          className="px-5 py-4 bg-white border-2 border-[#1c1c1c] rounded-xl font-semibold text-[#1a1a1a] text-sm hover:bg-[#faf8f3] transition-all flex items-center gap-2 disabled:opacity-40"
        >
          {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}{copied ? 'Copied' : 'Copy'}
        </button>
      </div>
      <p className="text-[#6b6559] text-xs mt-3 text-center">Unlimited and free — click a card to lock it, then reroll the rest.</p>
    </div>
  );
}
