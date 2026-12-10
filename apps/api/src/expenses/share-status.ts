/** Status of one debtor -> creditor share, as shown to the two people involved. */
export type ShareStatus = 'PENDING' | 'REPORTED' | 'SETTLED';

export function shareStatus(outstandingPaise: number, hasOpenReport: boolean): ShareStatus {
  if (outstandingPaise === 0) return 'SETTLED';
  return hasOpenReport ? 'REPORTED' : 'PENDING';
}
