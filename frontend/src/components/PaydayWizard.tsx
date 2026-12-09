import { useState } from 'react';
import { Card, FormField, PageHeader } from '../components/ui';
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
  onCancel: () => void;
  onGoBills: () => void;
}

export function PaydayWizard({
  settings,
  bills,
  onComplete,
  onSkip,
  onCancel,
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
  const pctTotal = needsPct + wantsPct + savingsPct;
  const validPct = pctTotal === 100;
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
    <>
      <PageHeader
        title="5-Minute Payday Plan"
        subtitle="Set up your salary split and daily spending limit for this cycle."
        action={
          <button type="button" className="btn btn-sm" onClick={onCancel}>
            Back to Home
          </button>
        }
      />

      <div className="page-stack">
        <Card
          title={`Step ${step} of 5`}
          action={
            <div className="wizard-steps-bar" style={{ width: 140 }} aria-hidden="true">
              {[1, 2, 3, 4, 5].map((n) => (
                <div key={n} className={`wizard-step-pip ${n <= step ? 'done' : ''}`} />
              ))}
            </div>
          }
        >
          {step === 1 && (
            <div className="stack">
              <div className="form-grid-2">
                <FormField
                  label={`1. Salary amount (${settings.currencySymbol})`}
                  required
                  htmlFor="wizard-salary"
                  error={salaryMinor <= 0 ? 'Enter a salary greater than 0.' : undefined}
                >
                  <input
                    id="wizard-salary"
                    className={`input ${salaryMinor <= 0 ? 'input-error' : ''}`}
                    type="number"
                    inputMode="decimal"
                    min="0"
                    value={salaryText}
                    onChange={(e) => setSalaryText(e.target.value)}
                  />
                </FormField>

                <FormField label="Payday date" required htmlFor="wizard-payday-date">
                  <input
                    id="wizard-payday-date"
                    className="input"
                    type="date"
                    value={paydayDate}
                    onChange={(e) => setPaydayDate(e.target.value)}
                  />
                </FormField>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                disabled={salaryMinor <= 0}
                onClick={() => setStep(2)}
              >
                Next: See Split
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="stack">
              <div className="row-wrap">
                <span className="muted">2. Adjust your split (must total 100%)</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => {
                    setNeedsPct(50);
                    setWantsPct(30);
                    setSavingsPct(20);
                  }}
                >
                  Use 50 / 30 / 20
                </button>
              </div>

              <div className="form-grid-2" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                <FormField label="Needs %" htmlFor="wizard-needs">
                  <input
                    id="wizard-needs"
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    value={needsPct}
                    onChange={(e) => setNeedsPct(Number(e.target.value))}
                  />
                </FormField>
                <FormField label="Wants %" htmlFor="wizard-wants">
                  <input
                    id="wizard-wants"
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    value={wantsPct}
                    onChange={(e) => setWantsPct(Number(e.target.value))}
                  />
                </FormField>
                <FormField label="Savings %" htmlFor="wizard-savings">
                  <input
                    id="wizard-savings"
                    className="input"
                    type="number"
                    min="0"
                    max="100"
                    value={savingsPct}
                    onChange={(e) => setSavingsPct(Number(e.target.value))}
                  />
                </FormField>
              </div>

              {!validPct ? (
                <div className="banner badge-bad" role="alert">
                  <span>Percentages currently add up to {pctTotal}%. They must equal 100%.</span>
                </div>
              ) : (
                <div className="card-subtle">
                  <div className="row">
                    <span>Needs ({needsPct}%)</span>
                    <strong className="tabular-nums">
                      {formatMoney(split.needsAmountMinor, settings.currencySymbol)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>Wants ({wantsPct}%)</span>
                    <strong className="tabular-nums">
                      {formatMoney(split.wantsAmountMinor, settings.currencySymbol)}
                    </strong>
                  </div>
                  <div className="row">
                    <span>Savings ({savingsPct}%)</span>
                    <strong className="tabular-nums" style={{ color: 'var(--good)' }}>
                      {formatMoney(split.savingsAmountMinor, settings.currencySymbol)}
                    </strong>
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
            </div>
          )}

          {step === 3 && (
            <div className="stack">
              <div className="card-subtle">
                <strong>
                  3. Review upcoming bills ({bills.filter((b) => !b.isPaid).length} unpaid)
                </strong>
                <span className="muted">
                  Bills are paid from your Needs budget first so your daily limit stays accurate.
                </span>
              </div>
              <button type="button" className="btn" onClick={onGoBills}>
                Add or Edit Bills
              </button>
              <div className="row">
                <button type="button" className="btn" onClick={() => setStep(2)}>
                  Back
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setStep(4)}>
                  Next: Daily Limit
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="stack">
              <FormField
                label={`4. Daily spending limit (${settings.currencySymbol}, optional)`}
                htmlFor="wizard-daily-limit"
                hint="Leave blank to let the app calculate your daily limit automatically."
              >
                <input
                  id="wizard-daily-limit"
                  className="input"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  placeholder="Automatic"
                  value={dailyLimitText}
                  onChange={(e) => setDailyLimitText(e.target.value)}
                />
              </FormField>
              <div className="row">
                <button type="button" className="btn" onClick={() => setStep(3)}>
                  Back
                </button>
                <button type="button" className="btn btn-primary" onClick={() => setStep(5)}>
                  Next: Confirm
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="stack">
              <div className="card-subtle">
                <strong>5. Ready to start your cycle</strong>
                <div className="row">
                  <span className="muted">Salary</span>
                  <strong className="tabular-nums">
                    {formatMoney(salaryMinor, settings.currencySymbol)}
                  </strong>
                </div>
                <div className="row">
                  <span className="muted">Split (Needs / Wants / Savings)</span>
                  <strong>
                    {needsPct}% / {wantsPct}% / {savingsPct}%
                  </strong>
                </div>
              </div>
              <div className="row">
                <button type="button" className="btn" onClick={() => setStep(4)}>
                  Back
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    const base = dailyLimitText.trim()
                      ? parseMajorToMinor(dailyLimitText)
                      : null;
                    onComplete(buildCycle(true, false), base);
                  }}
                >
                  Confirm Payday Plan
                </button>
              </div>
            </div>
          )}

          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12 }}>
            {!warnSkip ? (
              <button
                type="button"
                className="btn btn-sm btn-ghost"
                onClick={() => setWarnSkip(true)}
              >
                Skip for now
              </button>
            ) : (
              <div className="banner badge-warn">
                <span>Skipping means your daily limit won&apos;t match your new salary.</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => onSkip(buildCycle(false, true))}
                >
                  Skip Anyway
                </button>
              </div>
            )}
          </div>
        </Card>
      </div>
    </>
  );
}
