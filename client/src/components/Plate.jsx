import { initials } from '../lib/format.js';
import { petalAngle, petalPath, pointAt } from '../lib/plate.js';

const RIM_DOTS = 48;
const rim = Array.from({ length: RIM_DOTS }, (_, i) => pointAt(159, (i * 360) / RIM_DOTS));

export function Plate({ petals, label, title, subtitle, size = 'large', reveal = false }) {
  const path = petalPath(petals.length);
  const showNames = size === 'large';
  return (
    <svg className={`plate ${size} ${reveal ? 'reveal' : ''}`} viewBox="-172 -172 344 344" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      <circle className="plate-base" r="170" />
      <circle className="plate-ring" r="152" />
      {showNames && rim.map((dot) => <circle key={`${dot.x}${dot.y}`} className="plate-dot" cx={dot.x} cy={dot.y} r="2.6" />)}
      {petals.map((petal, index) => {
        const angle = petalAngle(index, petals.length);
        const spot = pointAt(petals.length > 16 ? 116 : 108, angle);
        return (
          <g key={petal.key} className={`petal ${petal.state} ${petal.mine ? 'mine' : ''}`} style={{ '--turn': index }}>
            <path d={path} transform={`rotate(${angle})`} />
            {showNames && (
              <text x={spot.x} y={spot.y} className={petals.length > 14 ? 'small' : undefined}>
                {petal.name ? initials(petal.name) : ''}
              </text>
            )}
          </g>
        );
      })}
      <circle className="plate-center" r="56" />
      {title && <text className={`plate-title ${title.length > 10 ? 'long' : ''}`} y={subtitle ? -4 : 6}>{title}</text>}
      {subtitle && <text className="plate-subtitle" y="19">{subtitle}</text>}
    </svg>
  );
}
