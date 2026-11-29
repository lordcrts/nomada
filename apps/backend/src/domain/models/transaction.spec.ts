import { TransactionStatus, isFinalStatus, isRejectedStatus } from './transaction';

describe('transaction status rules', () => {
  it('only PENDING is a non-final status', () => {
    expect(isFinalStatus(TransactionStatus.PENDING)).toBe(false);
    for (const status of ['APPROVED', 'DECLINED', 'VOIDED', 'ERROR'] as const) {
      expect(isFinalStatus(status)).toBe(true);
    }
  });

  it('DECLINED, VOIDED and ERROR are rejections', () => {
    expect(isRejectedStatus('DECLINED')).toBe(true);
    expect(isRejectedStatus('VOIDED')).toBe(true);
    expect(isRejectedStatus('ERROR')).toBe(true);
    expect(isRejectedStatus('APPROVED')).toBe(false);
    expect(isRejectedStatus('PENDING')).toBe(false);
  });
});
