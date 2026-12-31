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

const STEP_LABELS = ['Salary', 'Split', 'Bills', 'Daily Limit', 'Confirm'];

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
        <h2 className="h3">Setup Progress</h2>
        <span className="badge badge-accent tabular-nums">Step {step} of 5</span>
      </div>

      <ol className="stepper" aria-label="Payday plan steps">
        {STEP_LABELS.map((label, idx) => {
          const stepNum = idx + 1;
          const isDone = step > stepNum;
          const isActive = step === stepNum;
          return (
            <li
              key={label}
              className={`step-pill ${isActive ? 'active' : isDone ? 'done' : ''}`}
              aria-current={isActive ? 'step' : undefined}
            >
              <span>{isDone ? '✓ Done:' : `${stepNum}.`}</span>
              <span>{label}</span>
            </li>
          );
        })}
      </ol>

      {step === 1 && (
        <div className="stack">
          <div className="field">
            <label htmlFor="wizard-salary" className="field-label">
              1. Confirm your salary ({settings.currencySymbol})
            </label>
            <input
              id="wizard-salary"
              className="input tabular-nums"
              type="number"
              inputMode="decimal"
              value={salaryText}
              onChange={(e) => updateDraft({ salaryText: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="wizard-payday-date" className="field-label">
              Payday date
            </label>
            <input
              id="wizard-payday-date"
              className="input tabular-nums"
              type="date"
              value={paydayDate}
              onChange={(e) => updateDraft({ paydayDate: e.target.value })}
            />
          </div>
          <button
            type="button"
            className="btn btn-primary btn-block-mobile"
            disabled={salaryMinor <= 0 || !paydayDate}
            onClick={() => updateDraft({ step: 2 })}
          >
            Next: See Split
          </button>
        </div>
      )}

      {step === 2 && (
        <div className="stack">
          <span className="field-label">2. Your auto-split (must total 100%)</span>
          <div className="form-row-3">
            <div className="field">
              <label htmlFor="wizard-needs-pct" className="field-label">
                Needs %
              </label>
              <input
                id="wizard-needs-pct"
                className="input tabular-nums"
                type="number"
                value={needsPctText}
                onChange={(e) => updateDraft({ needsPctText: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="wizard-wants-pct" className="field-label">
                Wants %
              </label>
              <input
                id="wizard-wants-pct"
                className="input tabular-nums"
                type="number"
                value={wantsPctText}
                onChange={(e) => updateDraft({ wantsPctText: e.target.value })}
              />
            </div>
            <div className="field">
              <label htmlFor="wizard-savings-pct" className="field-label">
                Savings %
              </label>
              <input
                id="wizard-savings-pct"
                className="input tabular-nums"
                type="number"
                value={savingsPctText}
                onChange={(e) => updateDraft({ savingsPctText: e.target.value })}
              />
            </div>
          </div>
          {!validPct ? (
            <div className="banner banner-bad" role="alert">
              Percentages must be whole numbers that add up to 100%.
            </div>
          ) : (
            <div className="subcard">
              <div className="row">
                <span>Needs</span>
                <strong className="tabular-nums">
                  {formatMoney(split.needsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
              <div className="row">
                <span>Wants</span>
                <strong className="tabular-nums">
                  {formatMoney(split.wantsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
              <div className="row">
                <span>Savings</span>
                <strong className="tabular-nums">
                  {formatMoney(split.savingsAmountMinor, settings.currencySymbol)}
                </strong>
              </div>
            </div>
          )}
          <div className="btn-group">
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
        </div>
      )}

      {step === 3 && (
        <div className="stack">
          <span className="field-label">
            3. Bills due ({bills.filter((b) => !b.isPaid).length} unpaid)
          </span>
          <p className="muted" style={{ margin: 0 }}>
            Bills are taken out of your Needs budget first. Review or add bills, then tap Resume Payday Plan.
          </p>
          <div>
            <button type="button" className="btn" onClick={onGoBills}>
              Add / Edit Bills
            </button>
          </div>
          <div className="btn-group">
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
        </div>
      )}

      {step === 4 && (
        <div className="stack">
          <div className="field">
            <label htmlFor="wizard-daily-limit" className="field-label">
              4. Set daily spending limit ({settings.currencySymbol}, optional)
            </label>
            <input
              id="wizard-daily-limit"
              className="input tabular-nums"
              type="number"
              inputMode="decimal"
              placeholder="Leave blank for automatic daily limit"
              value={dailyLimitText}
              onChange={(e) => updateDraft({ dailyLimitText: e.target.value })}
            />
          </div>
          <div className="btn-group">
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
        </div>
      )}

      {step === 5 && (
        <div className="stack">
          <strong>5. Ready to start!</strong>
          <div className="subcard tabular-nums">
            <div>
              Salary: <strong>{formatMoney(salaryMinor, settings.currencySymbol)}</strong>
            </div>
            <div>
              Split: {needsPct ?? settings.needsPercent}% Needs /{' '}
              {wantsPct ?? settings.wantsPercent}% Wants /{' '}
              {savingsPct ?? settings.savingsPercent}% Savings
            </div>
          </div>
          <div className="btn-group">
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
        </div>
      )}

      {!warnSkip ? (
        <div className="btn-group" style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
          <button
            type="button"
            className="btn"
            onClick={() => updateDraft({ warnSkip: true })}
          >
            Skip for now
          </button>
          <button type="button" className="btn" onClick={onCancel}>
            Discard Draft
          </button>
        </div>
      ) : (
        <div className="banner banner-warn">
          <span>Skipping means your daily limit won&apos;t match your new salary.</span>
          <button
            type="button"
            className="btn"
            onClick={() => onSkip(buildCycle(false, true))}
          >
            Skip Anyway
          </button>
        </div>
      )}
    </section>
  );
}
