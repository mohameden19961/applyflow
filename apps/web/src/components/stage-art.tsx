import { APPLICATION_STATUSES } from '@applyflow/shared';
import { cx } from '../lib/cx';
import { StatusIcon } from './status';

/** The path from wishlist to offer, for empty states. */
export const StageArt = () => (
  <div aria-hidden className="flex items-center">
    {APPLICATION_STATUSES.filter((status) => status !== 'REJECTED').map((status, index) => (
      <div key={status} className="flex items-center">
        {index > 0 && <span className="h-px w-7 bg-line-strong/50" />}
        <span
          className={cx(
            'flex size-11 items-center justify-center rounded-full border border-line bg-surface',
            status === 'OFFER' && 'shadow-sm',
          )}
        >
          <StatusIcon status={status} size={20} />
        </span>
      </div>
    ))}
  </div>
);
