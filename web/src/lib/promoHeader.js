function pad(n) {
  return String(n).padStart(2, '0');
}

/** Live tick against a header promotion from GET /promotions/header. */
export function promoCountdown(promotion, now = Date.now()) {
  if (!promotion) return { show: false };
  const target = promotion.targetAt ? new Date(promotion.targetAt).getTime() : NaN;
  const showCountdown = Boolean(promotion.showCountdown && Number.isFinite(target) && target > now);
  const left = showCountdown ? Math.max(0, target - now) : 0;
  return {
    show: true,
    showCountdown,
    phase: promotion.phase,
    label: promotion.label || (promotion.phase === 'upcoming' ? 'Starts in' : 'Ends in'),
    name: promotion.name || '',
    slug: promotion.slug || '',
    d: pad(Math.floor(left / 8.64e7)),
    h: pad(Math.floor((left % 8.64e7) / 3.6e6)),
    m: pad(Math.floor((left % 3.6e6) / 6e4)),
    s: pad(Math.floor((left % 6e4) / 1000)),
  };
}
