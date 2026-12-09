import {
  calculatePaydaySplit,
  formatMoney,
  parseMajorToMinor,
  todayIso,
} from '../domain/finance';
import type { Bill, PaydayCycle, PaydayPlanDraft, UserSettings } from '../types/models';

interface Props {
  settings: UserSettings;
  bills: Bill[];
  draft: PaydayPlanDraft;
  onChangeDraft: (next: PaydayPlanDraft) => void;
  onComplete: (cycle: PaydayCycle, baseDailyLimitMinor: number | null) => void;
  onSkip: (cycle: PaydayCycle) => void;
  onCancel: () => void;
  onGoBills: () => void;
}

function parsePct(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

export function PaydayWizard({
  settings,
  bills,
  draft,
  onChangeDraft,
  onComplete,
  onSkip,
  onCancel,
  onGoBills,
}: Props) {
  const { step, salaryText, paydayDate, needsPctText, wantsPctText, savingsPctText, dailyLimitText, warnSkip } =
    draft;

  const updateDraft = (patch: Partial<PaydayPlanDraft>) => {
    onChangeDraft({ ...draft, ...patch });
  };

  const salaryMinor = parseMajorToMinor(salaryText);
  const needsPct = parsePct(needsPctText);
  const wantsPct = parsePct(wantsPctText);
  const savingsPct = parsePct(savingsPctText);
  const validPct =
    needsPct !== null &&
    wantsPct !== null &&
    savingsPct !== null &&
    needsPct + wantsPct + savingsPct === 100;
  const split = validPct
    ? calculatePaydaySplit(salaryMinor, needsPct, wantsPct, savingsPct)
    : { needsAmountMinor: 0, wantsAmountMinor: 0, savingsAmountMinor: 0 };

  const buildCycle = (completed: boolean, skipped: boolean): PaydayCycle => ({
    id: crypto.randomUUID(),
    paydayDate: paydayDate || todayIso(),
    salaryMinor,
    needsPercent: needsPct ?? settings.needsPercent,
    wantsPercent: wantsPct ?? settings.wantsPercent,
    savingsPercent: savingsPct ?? settings.savingsPercent,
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
              onChange={(e) => updateDraft({ salaryText: e.target.value })}
            />
          </label>
          <label>
            <span className="muted">Payday date</span>
            <input
              className="input"
              type="date"
              value={paydayDate}
              onChange={(e) => updateDraft({ paydayDate: e.target.value })}
            />
          </label>
          <button
            type="button"
            className="btn btn-primary"
            disabled={salaryMinor <= 0 || !paydayDate}
            onClick={() => updateDraft({ step: 2 })}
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
                value={needsPctText}
                onChange={(e) => updateDraft({ needsPctText: e.target.value })}
              />
            </label>
            <label style={{ flex: 1 }}>
              <span className="muted">Wants %</span>
              <input
                className="input"
                type="number"
                value={wantsPctText}
                onChange={(e) => updateDraft({ wantsPctText: e.target.value })}
              />
            </label>
            <label style={{ flex: 1 }}>
              <span className="muted">Savings %</span>
              <input
                className="input"
                type="number"
                value={savingsPctText}
                onChange={(e) => updateDraft({ savingsPctText: e.target.value })}
              />
            </label>
          </div>
          {!validPct ? (
            <div className="banner badge-bad">
              Percentages must be whole numbers that add up to 100%.
            </div>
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
            <button type="button" className="btn" onClick={() => updateDraft({ step: 1 })}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={!validPct}
              onClick={() => updateDraft({ step: 3 })}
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
            <button type="button" className="btn" onClick={() => updateDraft({ step: 2 })}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => updateDraft({ step: 4 })}
            >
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
            onChange={(e) => updateDraft({ dailyLimitText: e.target.value })}
          />
          <div className="row">
            <button type="button" className="btn" onClick={() => updateDraft({ step: 3 })}>
              Back
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => updateDraft({ step: 5 })}
            >
              Next: Confirm
            </button>
          </div>
        </>
      )}

      {step === 5 && (
        <>
          <strong>5. Ready to start!</strong>
          <p className="muted" style={{ margin: 0 }}>
            Salary: {formatMoney(salaryMinor, settings.currencySymbol)} · Split{' '}
            {needsPct ?? settings.needsPercent}/{wantsPct ?? settings.wantsPercent}/
            {savingsPct ?? settings.savingsPercent}
          </p>
          <div className="row">
            <button type="button" className="btn" onClick={() => updateDraft({ step: 4 })}>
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
        <div className="row">
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => updateDraft({ warnSkip: true })}
          >
            Skip for now
          </button>
          <button type="button" className="btn btn-sm" onClick={onCancel}>
            Discard Draft
          </button>
        </div>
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
