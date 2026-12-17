function pad(n) {
  return String(n).padStart(2, '0');
}

export function flashTiming(flash, now = Date.now()) {
  const enabled = flash?.enabled !== false;
  const start = flash?.startsAt ? new Date(flash.startsAt).getTime() : NaN;
  const end = flash?.endsAt ? new Date(flash.endsAt).getTime() : NaN;
  const manual = flash?.mode === 'fixed' || Number.isFinite(start) || Number.isFinite(end);
  let target = null;
  let label = 'Ends in';
  let phase = 'live';

  if (manual) {
    if (Number.isFinite(start) && now < start) {
      target = start;
      label = 'Starts in';
      phase = 'upcoming';
    } else if (Number.isFinite(end) && now < end) {
      target = end;
      label = 'Ends in';
      phase = 'live';
    } else if (Number.isFinite(end) && now >= end) {
      phase = 'ended';
      target = end;
      label = 'Ended';
    }
  }

  if (target == null && phase !== 'ended') {
    const midnight = new Date(now);
    midnight.setHours(23, 59, 59, 999);
    target = midnight.getTime();
    label = 'Ends in';
    phase = 'live';
  }

  const left = Math.max(0, (target || now) - now);
  const d = Math.floor(left / 8.64e7);
  const h = Math.floor((left % 8.64e7) / 3.6e6);
  const m = Math.floor((left % 3.6e6) / 6e4);
  const s = Math.floor((left % 6e4) / 1000);
  return {
    enabled,
    show: enabled && flash?.showCountdown !== false && phase !== 'ended',
    phase,
    label,
    d: pad(d),
    h: pad(h),
    m: pad(m),
    s: pad(s),
    totalHours: pad(Math.floor(left / 3.6e6)),
  };
}
