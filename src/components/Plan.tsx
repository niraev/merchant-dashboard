import type { Installment } from '../api/types'
import { isOverdue } from '../format'

/** The four payments of an order as four squares: paid, late or still to come. */
export function Plan({ installments }: { installments: Installment[] }) {
  const paid = installments.filter((i) => i.status === 'paid').length
  const late = installments.some((i) => isOverdue(i))
  return (
    <span className="plan-cell">
      <span className="plan" aria-hidden="true">
        {installments.map((i) => (
          <i key={i.seq} className={i.status === 'paid' ? 'paid' : isOverdue(i) ? 'late' : ''} />
        ))}
      </span>
      {paid} of {installments.length} paid
      {late && <span className="tag late">Late</span>}
    </span>
  )
}
