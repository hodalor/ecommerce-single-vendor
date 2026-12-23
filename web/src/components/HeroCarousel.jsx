import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { mediaUrl } from '../lib/format';

function SlideLink({ link, className, children }) {
  if (!link) return <div className={className}>{children}</div>;
  if (/^https?:\/\//i.test(link)) {
    return <a href={link} className={className} target="_blank" rel="noreferrer">{children}</a>;
  }
  return <Link to={link} className={className}>{children}</Link>;
}

export default function HeroCarousel({ carousel }) {
  const banners = (carousel?.banners || []).filter((b) => b.image);
  const interval = carousel?.intervalMs || 5000;
  const count = banners.length;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(0);
  }, [count]);

  useEffect(() => {
    if (count < 2) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), interval);
    return () => clearInterval(t);
  }, [count, interval]);

  if (!count) return null;

  const go = (dir) => setIndex((i) => (i + dir + count) % count);

  return (
    <div className="hero-carousel">
      {banners.map((b, i) => (
        <SlideLink
          key={b._id || b.image}
          link={b.link}
          className={`hero-slide ${i === index ? 'active' : ''}`}
        >
          {b.imageMobile ? (
            <picture>
              <source media="(max-width: 640px)" srcSet={mediaUrl(b.imageMobile)} />
              <img src={mediaUrl(b.image)} alt={b.title || 'Promotion'} />
            </picture>
          ) : (
            <img src={mediaUrl(b.image)} alt={b.title || 'Promotion'} />
          )}
        </SlideLink>
      ))}
      {count > 1 && (
        <>
          <button type="button" className="hero-nav prev" onClick={(e) => { e.preventDefault(); go(-1); }} aria-label="Previous">
            <ChevronLeft size={18} />
          </button>
          <button type="button" className="hero-nav next" onClick={(e) => { e.preventDefault(); go(1); }} aria-label="Next">
            <ChevronRight size={18} />
          </button>
          <div className="hero-dots">
            {banners.map((b, i) => (
              <button key={b._id || b.image} type="button" className={i === index ? 'active' : ''} onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
