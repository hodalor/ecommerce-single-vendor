import { useEffect, useState } from 'react';
import { useSettings } from '../context/SettingsContext';
import { api } from './api';

/** Menu links stay hidden until a live promotion or a marked flash-deal product exists. */
export function useDealLinks() {
  const { settings } = useSettings();
  const flashEnabled = settings.store?.flashDeal?.enabled !== false;
  const [showPromotions, setShowPromotions] = useState(false);
  const [hasFlashProducts, setHasFlashProducts] = useState(false);

  useEffect(() => {
    let alive = true;
    const load = () => {
      api('/promotions')
        .then((d) => {
          if (!alive) return;
          const live = (d.promotions || []).some((p) => p.phase === 'live');
          setShowPromotions(live);
        })
        .catch(() => {
          if (alive) setShowPromotions(false);
        });

      if (!flashEnabled) {
        setHasFlashProducts(false);
        return;
      }

      api('/products', { params: { flash: true, limit: 1 } })
        .then((d) => {
          if (!alive) return;
          setHasFlashProducts((d.total || 0) > 0 || (d.products || []).length > 0);
        })
        .catch(() => {
          if (alive) setHasFlashProducts(false);
        });
    };

    load();
    const refresh = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(refresh);
    };
  }, [flashEnabled]);

  return {
    showPromotions,
    showFlash: flashEnabled && hasFlashProducts,
  };
}
