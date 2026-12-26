import { Check, Clock, Minus, TriangleAlert, Undo2 } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';

const ICONS = { confirmed: Check, submitted: Clock, rejected: Undo2, late: TriangleAlert, due: Minus };

export function statusOf(payment, round) {
  if (payment) return payment.status;
  return round.overdue ? 'late' : 'due';
}

export function PaymentStatus({ payment, round, iconOnly = false }) {
  const { t } = useI18n();
  const status = statusOf(payment, round);
  const Icon = ICONS[status];
  const label = t(`payment.${status}`);
  return (
    <span className={`status ${status}`} title={iconOnly ? label : undefined}>
      <Icon aria-hidden />
      <span className={iconOnly ? 'visually-hidden' : undefined}>{label}</span>
    </span>
  );
}
