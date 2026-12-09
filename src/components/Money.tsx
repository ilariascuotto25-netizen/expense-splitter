import { moneyParts } from '../lib/format';
import { useCountUp } from '../lib/useCountUp';
import type { Currency } from '../lib/types';

interface Props {
  cents: number;
  currency: Currency;
  className?: string;
}

/** An amount with the cents set smaller and lighter, e.g. €156,00. Reads as one value to screen readers. */
export function Money({ cents, currency, className }: Props) {
  const { main, cents: tail } = moneyParts(cents, currency);
  return (
    <span className={`money${className ? ` ${className}` : ''}`}>
      {main}
      {tail && <span className="money__cents">{tail}</span>}
    </span>
  );
}

/** Money that counts up to its value when it appears or changes. */
export function AnimatedMoney(props: Props) {
  const shown = useCountUp(props.cents, 1100);
  return <Money {...props} cents={shown} />;
}
