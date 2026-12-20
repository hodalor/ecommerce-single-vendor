import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { mediaUrl } from '../lib/format';

function SlideLink({ link, className, children }) {
  if (!link) return <div className={className}>{children}</div>;
  if (/^https?:\/\//i.test(link)) {
    return <a href={link} className={className} target="_blank" rel="noreferrer">{children}</a>;
  }
  return <Link to={link} className={className}>{children}</Link>;
}

function OriginalHero({ fallback }) {
  return (
    <div className="hero">
      <div className="hero-glow" />
      <div className="hero-copy">
        <span className="eyebrow">{fallback.eyebrow}</span>
        <h1>
          {fallback.title}<br />
          <span className="text-gradient">{fallback.highlight}</span>
        </h1>
        <p>{fallback.subtitle}</p>
        <div className="hero-cta">
          <Link to="/shop" className="btn btn-primary btn-lg">
            Shop now <ArrowRight size={18} />
          </Link>
          <Link to="/shop?flash=true" className="btn btn-ghost-light btn-lg">Today's deals</Link>
        </div>
      </div>
      <div className="hero-visual">
        {fallback.visual}
      </div>
    </div>
  );
}

export default function HeroCarousel({ carousel, fallback }) {
  const banners = (carousel?.banners || []).filter((b) => b.image);
  const height = carousel?.heightPx || 420;
  const interval = carousel?.intervalMs || 5000;
  void interval;
  const count = banners.length + 1;
  const [index, setIndex] = useState(0);
  const rootRef = useRef(null);

  useEffect(() => {
    setIndex(0);
  }, [banners.length]);

  useEffect(() => {
    if (count < 2) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), interval);
    return () => clearInterval(t);
  }, [count, interval]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    const syncMediaHeight = () => {
      const active = root.querySelector('.hero-slide.active');
      const media = active?.querySelector(':scope > img') || active?.querySelector('.hero');
      const heightPx = media ? media.getBoundingClientRect().height : root.getBoundingClientRect().height;
      root.style.setProperty('--hero-media-h', `${Math.round(heightPx)}px`);
    };

    syncMediaHeight();
    const observer = new ResizeObserver(syncMediaHeight);
    observer.observe(root);
    const images = [...root.querySelectorAll('.hero-slide > img')];
    images.forEach((img) => img.addEventListener('load', syncMediaHeight));
    window.addEventListener('resize', syncMediaHeight);
    return () => {
      observer.disconnect();
      images.forEach((img) => img.removeEventListener('load', syncMediaHeight));
      window.removeEventListener('resize', syncMediaHeight);
    };
  }, [index, banners.length, count]);

  if (!banners.length) {
    return (
      <div style={{ minHeight: height }}>
        <OriginalHero fallback={fallback} />
      </div>
    );
  }

  const go = (dir) => setIndex((i) => (i + dir + count) % count);

  return (
    <div ref={rootRef} className="hero-carousel" style={{ '--hero-h': `${height}px` }}>
      <div className={`hero-slide ${index === 0 ? 'active' : ''}`}>
        <OriginalHero fallback={fallback} />
      </div>
      {banners.map((b, i) => (
        <SlideLink
          key={b._id || b.image}
          link={b.link}
          className={`hero-slide ${i + 1 === index ? 'active' : ''}`}
        >
          <img src={mediaUrl(b.image)} alt={b.title || 'Promotion'} />
          {(b.title || b.subtitle || b.ctaLabel) && (
            <div className="hero-slide-copy">
              {b.title && <h2>{b.title}</h2>}
              {b.subtitle && <p>{b.subtitle}</p>}
              {b.ctaLabel && (
                <span className="btn btn-primary btn-sm">
                  {b.ctaLabel} <ArrowRight size={14} />
                </span>
              )}
            </div>
          )}
        </SlideLink>
      ))}
      <button type="button" className="hero-nav prev" onClick={(e) => { e.preventDefault(); go(-1); }} aria-label="Previous">
        <ChevronLeft size={20} />
      </button>
      <button type="button" className="hero-nav next" onClick={(e) => { e.preventDefault(); go(1); }} aria-label="Next">
        <ChevronRight size={20} />
      </button>
      <div className="hero-dots">
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`} />
        ))}
      </div>
    </div>
  );
}
