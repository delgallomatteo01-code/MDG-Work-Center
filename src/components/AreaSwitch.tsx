import { Briefcase, House, Layers } from 'lucide-react';
import { useStore } from '../store';
import { AREA_FILTERS, cx } from '../lib';

const ICON = { tutte: Layers, lavoro: Briefcase, personale: House };

/** Filtro globale Lavoro / Personale: vale per dashboard, task, calendario e archivio. */
export function AreaSwitch() {
  const { area, setArea } = useStore();
  return (
    <div className="segmented area-switch" role="radiogroup" aria-label="Area">
      {AREA_FILTERS.map((f) => {
        const Icon = ICON[f.id];
        return (
          <button key={f.id} role="radio" aria-checked={area === f.id} className={cx(area === f.id && 'active', `sw-${f.id}`)} onClick={() => setArea(f.id)}>
            <Icon size={14} /> {f.label}
          </button>
        );
      })}
    </div>
  );
}
