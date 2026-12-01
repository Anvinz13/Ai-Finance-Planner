import { useState } from 'react';
import {
  calculatePaydaySplit,
  formatMoney,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type { Bill, PaydayCycle, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  bills: Bill[];
  onComplete: (cycle: PaydayCycle, baseDailyLimitMinor: number | null) => void;
  onSkip: (cycle: PaydayCycle) => void;
  onGoBills: () => void;
}

export function PaydayWizard({
  settings,
  bills,
  onComplete,
  onSkip,
  onGoBills,
}: Props) {
  const [step, setStep] = useState(1);
  const [salaryText, setSalaryText] = useState('50000');
  const [paydayDate, setPaydayDate] = useState(todayIso());
  const [needsPct, setNeedsPct] = useState(settings.needsPercent);
  const [wantsPct, setWantsPct] = useState(settings.wantsPercent);
  const [savingsPct, setSavingsPct] = useState(settings.savingsPercent);
  const [dailyLimitText, setDailyLimitText] = useState(
    settings.baseDailyLimitMinor ? String(settings.baseDailyLimitMinor / 100) : '',
  );
  const [warnSkip, setWarnSkip] = useState(false);

  const salaryMinor = parseMajorToMinor(salaryText);
  const validPct = needsPct + wantsPct + savingsPct === 100;
  const split = validPct
    ? calculatePaydaySplit(salaryMinor, needsPct, wantsPct, savingsPct)
    : { needsAmountMinor: 0, wantsAmountMinor: 0, savingsAmountMinor: 0 };

  const buildCycle = (completed: boolean, skipped: boolean): PaydayCycle => ({
    id: crypto.randomUUID(),
    paydayDate,
    salaryMinor,
    needsPercent: needsPct,
    wantsPercent: wantsPct,
    savingsPercent: savingsPct,
    needsAmountMinor: split.needsAmountMinor,
    wantsAmountMinor: split.wantsAmountMinor,
    savingsAmountMinor: split.savingsAmountMinor,
    wizardCompleted: completed,
    wizardSkipped: skipped,
    updatedAtUtc: new Date().toISOString(),
    isDeleted: false,
  });

  return (
    <section className="card">
      <div className="row">
        <strong>5-Minute Payday Plan</strong>
        <span className="muted">Step {step} of 5</span>
      </div>

      {step === 1 && (
        <>
          <label>
            <span className="muted">1. Confirm your salary ({settings.currencySymbol})</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              value={salaryText}
              onChange={(e) => setSalaryText(e.target.value)}
            />
          </label>
          <label>
            <span className="muted">Payday date</span>
            <input
              className="input"
              type="date"
              value={paydayDate}
              onChange={(e) => setPaydayDate(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={salaryMinor <= 0}
            onClick={() => setStep(2)}
          >
            Next: See Split
          </button>
        </>
      )}

      {step === 2 && (
        <>
          <span className="muted">2. Your auto-split (must total 100%)</span>
          <div className="row">
            <label style={{ flex: 1 }}>
              <span className="muted">Needs %</span>
              <input
                className="input"
                type="number"
                value={needsPct}
                onChange={(e) => setNeedsPct(Number(e.target.value))}
              />
            </label>
            <label style={{ flex: 1 }}>
              <span className="muted">Wants %</span>
              <input
                className="input"
                type="number"
                value={wantsPct}
                onChange={(e) => setWantsPct(Number(e.target.value))}
              />
            </label>
            <label style={{ flex: 1 }}>
              <span className="muted">Savings %</span>
              <input
                className="input"
                type="number"
                value={savingsPct}
                onChange={(e) => setSavingsPct(Number(e.target.value))}
              />
            </label>
          </div>
          {!validPct ? (
            <div className="banner badge-bad">Percentages must add up to 100%.</div>
          ) : (
            <div className="card" style={{ background: 'var(--surface-alt)' }}>
              <div className="row">
                <span>Needs</span>
                <strong>{formatMoney(split.needsAmountMinor, settings.currencySymbol)}</strong>
              </div>
              <div className="row">
                <span>Wants</span>
                <strong>{formatMoney(split.wantsAmountMinor, settings.currencySymbol)}</strong>
              </div>
              <div className="row">
                <span>Savings</span>
                <strong>{formatMoney(split.savingsAmountMinor, settings.currencySymbol)}</strong>
              </div>
            </div>
          )}
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(1)}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!validPct}
              onClick={() => setStep(3)}
            >
              Next: Bills
            </button>
          </div>
        </>
      )}

      {step === 3 && (
        <>
          <span className="muted">3. Bills due ({bills.filter((b) => !b.isPaid).length} unpaid)</span>
          <p className="muted" style={{ margin: 0 }}>
            Bills are taken out of your Needs budget first.
          </p>
          <button type="button" className="btn" onClick={onGoBills}>
            Add / Edit Bills
          </button>
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(2)}>
              Back
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setStep(4)}>
              Next: Daily Limit
            </button>
          </div>
        </>
      )}

      {step === 4 && (
        <>
          <span className="muted">4. Set daily spending limit (optional)</span>
          <input
            className="input"
            type="number"
            placeholder="Leave blank for automatic daily limit"
            value={dailyLimitText}
            onChange={(e) => setDailyLimitText(e.target.value)}
          />
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(3)}>
              Back
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setStep(5)}>
              Next: Confirm
            </button>
          </div>
        </>
      )}

      {step === 5 && (
        <>
          <strong>5. Ready to start!</strong>
          <p className="muted" style={{ margin: 0 }}>
            Salary: {formatMoney(salaryMinor, settings.currencySymbol)} · Split {needsPct}/
            {wantsPct}/{savingsPct}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => setStep(4)}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => {
                const base = dailyLimitText.trim() ? parseMajorToMinor(dailyLimitText) : null;
                onComplete(buildCycle(true, false), base);
              }}
            >
              Confirm Payday Plan
            </button>
          </div>
        </>
      )}

      {!warnSkip ? (
        <button type="button" className="btn btn-sm" onClick={() => setWarnSkip(true)}>
          Skip for now
        </button>
      ) : (
        <div className="banner badge-warn">
          Skipping means your daily limit won&apos;t match your new salary.{' '}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => onSkip(buildCycle(false, true))}
          >
            Skip Anyway
          </button>
        </div>
      )}
    </section>
  );
}
