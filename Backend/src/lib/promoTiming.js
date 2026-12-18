import { promoPhase } from '../models/Promotion.js';

export function pad(n) {
  return String(n).padStart(2, '0');
}

/** Pick the promotion to drive the storefront header countdown. */
export function pickHeaderPromotion(promotions, now = new Date()) {
  const list = (promotions || [])
    .map((p) => ({ ...p, phase: promoPhase(p, now) }))
    .filter((p) => p.phase === 'live' || p.phase === 'upcoming');

  const live = list
    .filter((p) => p.phase === 'live')
    .sort((a, b) => {
      const ae = a.endsAt ? new Date(a.endsAt).getTime() : Infinity;
      const be = b.endsAt ? new Date(b.endsAt).getTime() : Infinity;
      return ae - be;
    });
  const upcoming = list
    .filter((p) => p.phase === 'upcoming')
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  const pick = live[0] || upcoming[0] || null;
  if (!pick) return null;

  const targetAt = pick.phase === 'upcoming' ? pick.startsAt : pick.endsAt;
  if (!targetAt) {
    return {
      _id: pick._id,
      name: pick.name,
      slug: pick.slug,
      phase: pick.phase,
      label: pick.phase === 'upcoming' ? 'Starts in' : 'Ends in',
      targetAt: null,
      showCountdown: false,
      comingSoonMessage: pick.comingSoonMessage || '',
      description: pick.description || '',
      bannerImage: pick.bannerImage || '',
    };
  }

  return {
    _id: pick._id,
    name: pick.name,
    slug: pick.slug,
    phase: pick.phase,
    label: pick.phase === 'upcoming' ? 'Starts in' : 'Ends in',
    targetAt,
    showCountdown: true,
    comingSoonMessage: pick.comingSoonMessage || '',
    description: pick.description || '',
    bannerImage: pick.bannerImage || '',
  };
}

export function countdownParts(targetAt, now = Date.now()) {
  const left = Math.max(0, new Date(targetAt).getTime() - now);
  return {
    left,
    d: pad(Math.floor(left / 8.64e7)),
    h: pad(Math.floor((left % 8.64e7) / 3.6e6)),
    m: pad(Math.floor((left % 3.6e6) / 6e4)),
    s: pad(Math.floor((left % 6e4) / 1000)),
  };
}
