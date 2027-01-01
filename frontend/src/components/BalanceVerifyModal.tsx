import { useEffect, useMemo, useRef, useState } from 'react';
import { formatMoney, parseMajorToMinor } from '../domain/finance';

interface Props {
  open: boolean;
  displayedBalanceMinor: number;
  currencySymbol: string;
  onConfirmMatch: () => void;
  onAdjustBalance: (diffMinor: number) => void;
  onVerifyWithoutAdjust: (actualMinor: number) => void;
  onGoToManualEntry: (kind: 'spend' | 'add-money') => void;
  onClose: () => void;
}

function parseSignedMajorToMinor(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const isNegative = trimmed.startsWith('-');
  const unsigned = trimmed.replace(/^-/, '');
  if (!/[0-9]/.test(unsigned)) return null;
  const absMinor = parseMajorToMinor(unsigned);
  return isNegative ? -absMinor : absMinor;
}

export function BalanceVerifyModal({
  open,
  displayedBalanceMinor,
  currencySymbol,
  onConfirmMatch,
  onAdjustBalance,
  onVerifyWithoutAdjust,
  onGoToManualEntry,
  onClose,
}: Props) {
  const [actualText, setActualText] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setActualText('');
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 20);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  const parsedActualMinor = useMemo(() => parseSignedMajorToMinor(actualText), [actualText]);
  const diffMinor =
    parsedActualMinor !== null ? parsedActualMinor - displayedBalanceMinor : null;

  if (!open) return null;

  const isExactMatch = diffMinor === 0;
  const hasDiscrepancy = diffMinor !== null && diffMinor !== 0;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="balance-verify-title"
      >
        <div className="row" style={{ alignItems: 'flex-start' }}>
          <div className="stack-tight">
            <h2 id="balance-verify-title" className="h2">
              Verify My Balance
            </h2>
            <p className="muted" style={{ margin: 0 }}>
              Compare your tracked balance left with your actual account or cash balance.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            aria-label="Close balance verification"
          >
            Close
          </button>
        </div>

        <div className="subcard">
          <div className="row-nowrap">
            <span className="kpi-label">Displayed Balance Left</span>
            <strong className="kpi-value tabular-nums" style={{ fontSize: 22 }}>
              {formatMoney(displayedBalanceMinor, currencySymbol)}
            </strong>
          </div>
        </div>

        <div className="field">
          <label htmlFor="actual-balance-input">
            Actual Current Balance ({currencySymbol})
          </label>
          <input
            ref={inputRef}
            id="actual-balance-input"
            type="text"
            inputMode="decimal"
            value={actualText}
            onChange={(e) => setActualText(e.target.value)}
            placeholder={`e.g. ${(displayedBalanceMinor / 100).toFixed(0)}`}
          />
          <span className="field-hint">
            Enter your real available balance to check for any discrepancy.
          </span>
        </div>

        {isExactMatch && (
          <div className="banner banner-good" role="status">
            <span>
              Exact match! Your tracked balance matches your actual balance.
            </span>
          </div>
        )}

        {hasDiscrepancy && diffMinor !== null && (
          <div
            className={`banner ${diffMinor < 0 ? 'banner-warn' : 'banner-info'}`}
            role="status"
          >
            <div className="stack-tight" style={{ gap: 4 }}>
              <strong>
                Discrepancy:{' '}
                {diffMinor > 0
                  ? `+${formatMoney(diffMinor, currencySymbol)} higher`
                  : `-${formatMoney(Math.abs(diffMinor), currencySymbol)} lower`}{' '}
                than tracked
              </strong>
              <span className="muted">
                {diffMinor < 0
                  ? `You have ${formatMoney(Math.abs(diffMinor), currencySymbol)} less than logged — likely an unlogged spend or fee.`
                  : `You have ${formatMoney(diffMinor, currencySymbol)} more than logged — could be a refund, gift, or opening balance.`}
              </span>
            </div>
          </div>
        )}

        <div className="modal-actions" style={{ flexWrap: 'wrap' }}>
          {!hasDiscrepancy && (
            <>
              <button
                type="button"
                className="btn btn-block-mobile"
                onClick={onClose}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary btn-block-mobile"
                onClick={isExactMatch || parsedActualMinor === null ? onConfirmMatch : () => onConfirmMatch()}
                disabled={parsedActualMinor !== null && !isExactMatch}
              >
                {parsedActualMinor === null ? 'Yes, Matches Displayed' : 'Confirm & Mark Verified'}
              </button>
            </>
          )}

          {hasDiscrepancy && diffMinor !== null && parsedActualMinor !== null && (
            <>
              <button
                type="button"
                className="btn btn-ghost btn-block-mobile"
                onClick={() => onVerifyWithoutAdjust(parsedActualMinor)}
              >
                Mark Verified Only
              </button>
              <button
                type="button"
                className="btn btn-block-mobile"
                onClick={() => onGoToManualEntry(diffMinor < 0 ? 'spend' : 'add-money')}
              >
                {diffMinor < 0 ? 'Log Spend Manually' : 'Add Money Manually'}
              </button>
              <button
                type="button"
                className="btn btn-primary btn-block-mobile"
                onClick={() => onAdjustBalance(diffMinor)}
              >
                Adjust Balance (
                {diffMinor > 0
                  ? `+${formatMoney(diffMinor, currencySymbol)}`
                  : `-${formatMoney(Math.abs(diffMinor), currencySymbol)}`}
                )
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
