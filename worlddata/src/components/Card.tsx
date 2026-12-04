import type { Country } from '../data/types';
import { Radar } from './Radar';
import { t } from '../i18n/lang';

export function Flag({ iso, className = 'flag', alt }: { iso: string; className?: string; alt?: string }) {
  return <img src={`./flags/${iso}.svg`} alt={alt ?? ''} className={className} loading="lazy" draggable={false} />;
}

interface CardProps {
  country: Country;
  size?: 'sm' | 'md' | 'lg';
  selected?: boolean;
  selectedLabel?: string;
  disabled?: boolean;
  onClick?: () => void;
  onZoom?: () => void;
  footer?: React.ReactNode;
  showRadar?: boolean;
  testId?: string;
}

/** 国カード（国名・国旗・レーダーチャート） */
export function CountryCard({ country, size = 'md', selected, selectedLabel, disabled, onClick, onZoom, footer, showRadar = true, testId }: CardProps) {
  const radarSize = size === 'lg' ? 200 : size === 'md' ? 118 : 86;
  const body = (
    <>
      {selected && <span className="card-badge" aria-hidden="true">{selectedLabel ?? '✓'}</span>}
      <div className="card-head">
        <Flag iso={country.iso3} />
        <div className="card-name">{country.ja}</div>
      </div>
      {showRadar && <Radar radar={country.radar} size={radarSize} label={t(`${country.ja}の`, `${country.ja}: `)} showValues={size === 'lg'} />}
      {footer}
    </>
  );
  const cls = `country-card size-${size}${selected ? ' selected' : ''}${disabled ? ' disabled' : ''}`;
  return (
    <div className="card-wrap">
      {onClick ? (
        <button type="button" className={cls} onClick={onClick} disabled={disabled} aria-pressed={selected} data-testid={testId} data-iso={country.iso3}>
          {body}
        </button>
      ) : (
        <div className={cls} data-testid={testId} data-iso={country.iso3}>{body}</div>
      )}
      {onZoom && (
        <button type="button" className="zoom-btn" onClick={onZoom} aria-label={t(`${country.ja}を拡大表示`, `Zoom in on ${country.ja}`)}>
          🔍
        </button>
      )}
    </div>
  );
}

export function CardBack({ label }: { label?: string }) {
  return (
    <div className="country-card size-md card-back" aria-label={label ?? t('裏向きのカード', 'Face-down card')}>
      <div className="card-back-globe">🌐</div>
      <div className="card-back-title">WORLD DATA BATTLE</div>
    </div>
  );
}
