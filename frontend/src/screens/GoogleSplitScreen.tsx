import { useEffect, useMemo, useState } from 'react';
import {
  buildUpiPaymentUrl,
  calculateEqualSplitShares,
  formatDate,
  formatGoogleSplitSummary,
  formatMoney,
  getLastMonthUnpaidSplits,
  getParticipantPaidMinor,
  getParticipantRemainingMinor,
  parseMajorToMinor,
  parseSplitParticipants,
  todayIso,
} from '../domain/finance';
import type {
  ExpenseSplit,
  SpendBucket,
  SplitMode,
  SplitParticipant,
  SplitSourceType,
  UserSettings,
} from '../types/models';

export interface SplitPrefill {
  title: string;
  totalAmountMinor: number;
  sourceType: SplitSourceType;
  sourceId: string | null;
}

interface DraftPerson {
  id: string;
  name: string;
  upiId: string;
  customAmountText: string;
}

interface Props {
  settings: UserSettings;
  splits: ExpenseSplit[];
  prefill: SplitPrefill | null;
  onClearPrefill: () => void;
  onCreateSplit: (input: {
    title: string;
    totalAmountMinor: number;
    splitMode: SplitMode;
    participants: SplitParticipant[];
    sourceType: SplitSourceType;
    sourceId: string | null;
    bucket: SpendBucket;
    note: string | null;
    splitDate: string;
  }) => void;
  onSettleParticipant: (
    split: ExpenseSplit,
    participantId: string,
    amountMinor: number,
    bucket: SpendBucket,
  ) => void;
  onDeleteSplit: (id: string) => void;
}

function makeDraftPerson(): DraftPerson {
  return {
    id: crypto.randomUUID(),
    name: '',
    upiId: '',
    customAmountText: '',
  };
}

export function GoogleSplitScreen({
  settings,
  splits,
  prefill,
  onClearPrefill,
  onCreateSplit,
  onSettleParticipant,
  onDeleteSplit,
}: Props) {
  const [title, setTitle] = useState(prefill?.title ?? '');
  const [amountText, setAmountText] = useState(
    prefill && prefill.totalAmountMinor > 0 ? String(prefill.totalAmountMinor / 100) : '',
  );
  const [splitMode, setSplitMode] = useState<SplitMode>('Equal');
  const [bucket, setBucket] = useState<SpendBucket>(
    prefill?.sourceType === 'Bill' || prefill?.sourceType === 'Petrol' ? 'Needs' : 'Wants',
  );
  const [note, setNote] = useState('');
  const [splitDate, setSplitDate] = useState(todayIso());
  const [yourCustomText, setYourCustomText] = useState('');
  const [yourUpiId, setYourUpiId] = useState('');
  const [people, setPeople] = useState<DraftPerson[]>([makeDraftPerson()]);
  const [sourceType, setSourceType] = useState<SplitSourceType>(prefill?.sourceType ?? 'Manual');
  const [sourceId, setSourceId] = useState<string | null>(prefill?.sourceId ?? null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [copiedSplitId, setCopiedSplitId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [partialInputs, setPartialInputs] = useState<Record<string, string>>({});
  const [settleBuckets, setSettleBuckets] = useState<Record<string, SpendBucket>>({});
  const [settleError, setSettleError] = useState('');

  useEffect(() => {
    if (!prefill) return;
    setTitle(prefill.title);
    setAmountText(prefill.totalAmountMinor > 0 ? String(prefill.totalAmountMinor / 100) : '');
    setSourceType(prefill.sourceType);
    setSourceId(prefill.sourceId);
    setBucket(
      prefill.sourceType === 'Bill' || prefill.sourceType === 'Petrol' ? 'Needs' : 'Wants',
    );
    setSplitMode('Equal');
    setError('');
    setFeedback('');
  }, [prefill]);

  const totalMinor = parseMajorToMinor(amountText);
  const totalParticipantsCount = 1 + people.length;
  const equalShares = calculateEqualSplitShares(totalMinor, totalParticipantsCount);

  const customSharesSumMinor =
    parseMajorToMinor(yourCustomText) +
    people.reduce((sum, p) => sum + parseMajorToMinor(p.customAmountText), 0);

  const lastMonthUnpaid = useMemo(() => getLastMonthUnpaidSplits(splits), [splits]);

  const overview = useMemo(() => {
    let pendingCollectMinor = 0;
    let activeCount = 0;
    let settledCount = 0;

    for (const s of splits) {
      const parsed = parseSplitParticipants(s.participantsJson);
      const others = parsed.filter((p) => !p.isSelf);
      const unpaid = others.filter((p) => getParticipantRemainingMinor(p) > 0);
      if (unpaid.length === 0) {
        settledCount += 1;
      } else {
        activeCount += 1;
        pendingCollectMinor += unpaid.reduce((sum, p) => sum + getParticipantRemainingMinor(p), 0);
      }
    }

    return { pendingCollectMinor, activeCount, settledCount };
  }, [splits]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Enter an expense title for this split.');
      return;
    }
    if (totalMinor <= 0) {
      setError('Enter a total amount greater than 0.');
      return;
    }
    if (people.some((p) => !p.name.trim())) {
      setError('Enter a name for every person in the split.');
      return;
    }

    let participants: SplitParticipant[];
    if (splitMode === 'Equal') {
      participants = [
        {
          id: 'self',
          name: 'You (Paid)',
          upiId: yourUpiId.trim() || null,
          shareMinor: equalShares[0] ?? 0,
          isPaid: true,
          isSelf: true,
        },
        ...people.map((p, idx) => ({
          id: p.id,
          name: p.name.trim(),
          upiId: p.upiId.trim() || null,
          shareMinor: equalShares[idx + 1] ?? 0,
          isPaid: false,
          isSelf: false,
        })),
      ];
    } else {
      if (customSharesSumMinor !== totalMinor) {
        setError(
          `Custom shares (${formatMoney(customSharesSumMinor, settings.currencySymbol)}) must equal total (${formatMoney(totalMinor, settings.currencySymbol)}).`,
        );
        return;
      }
      participants = [
        {
          id: 'self',
          name: 'You (Paid)',
          upiId: yourUpiId.trim() || null,
          shareMinor: parseMajorToMinor(yourCustomText),
          isPaid: true,
          isSelf: true,
        },
        ...people.map((p) => ({
          id: p.id,
          name: p.name.trim(),
          upiId: p.upiId.trim() || null,
          shareMinor: parseMajorToMinor(p.customAmountText),
          isPaid: false,
          isSelf: false,
        })),
      ];
    }

    setError('');
    onCreateSplit({
      title: title.trim(),
      totalAmountMinor: totalMinor,
      splitMode,
      participants,
      sourceType,
      sourceId,
      bucket,
      note: note.trim() || null,
      splitDate: splitDate || todayIso(),
    });

    setTitle('');
    setAmountText('');
    setNote('');
    setSplitDate(todayIso());
    setYourCustomText('');
    setPeople([makeDraftPerson()]);
    setSourceType('Manual');
    setSourceId(null);
    onClearPrefill();
    setFeedback('Google Split created. Share the split summary or track payments below.');
  };

  const handleSettle = (
    split: ExpenseSplit,
    participantId: string,
    amountMinor: number,
    remainingMinor: number,
  ) => {
    if (amountMinor <= 0 || amountMinor > remainingMinor) {
      setSettleError(
        `Enter an amount between 0.01 and ${formatMoney(remainingMinor, settings.currencySymbol)}.`,
      );
      return;
    }
    setSettleError('');
    const key = `${split.id}:${participantId}`;
    const chosenBucket = settleBuckets[key] ?? split.bucket ?? 'Wants';
    onSettleParticipant(split, participantId, amountMinor, chosenBucket);
    setPartialInputs((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setFeedback(
      `Recorded ${formatMoney(amountMinor, settings.currencySymbol)} in ${chosenBucket} and Spend Log (counted in ${split.splitDate.slice(0, 7)}).`,
    );
  };

  const handleShareOrCopy = async (split: ExpenseSplit) => {
    const text = formatGoogleSplitSummary(split, settings.currencySymbol);
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Google Split: ${split.title}`,
          text,
        });
        setCopiedSplitId(split.id);
        return;
      } catch {
        // Fallback to clipboard copy if user cancels or share fails
      }
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      setCopiedSplitId(split.id);
      setTimeout(() => {
        setCopiedSplitId((cur) => (cur === split.id ? null : cur));
      }, 2500);
    }
  };

  const sortedSplits = useMemo(
    () => [...splits].sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc)),
    [splits],
  );

  return (
    <div className="stack-lg">
      <section className="card">
        <div className="row">
          <div>
            <h2 className="h3">Google Split</h2>
            <div className="muted">
              Split expenses equally or by custom amounts, send Google Pay / UPI requests, and track
              who has settled.
            </div>
          </div>
          <span className="badge badge-secondary">GPay / UPI Ready</span>
        </div>

        <div className="kpi-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
          <div className="subcard">
            <span className="kpi-label">Active Splits</span>
            <strong className="kpi-value tabular-nums">{overview.activeCount}</strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">Pending to Collect</span>
            <strong className="kpi-value tabular-nums">
              {formatMoney(overview.pendingCollectMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="subcard">
            <span className="kpi-label">All Settled</span>
            <strong className="kpi-value tabular-nums">{overview.settledCount}</strong>
          </div>
        </div>
      </section>

      <section className="card" aria-label="Last Month's Splits">
        <div className="row">
          <div>
            <h2 className="h3">Last Month&apos;s Splits</h2>
            <div className="muted">
              Settle unpaid splits from last month (full or partial). Payments deduct from
              Needs/Wants and count toward last month&apos;s total.
            </div>
          </div>
          <span className={`badge ${lastMonthUnpaid.length > 0 ? 'badge-warn' : 'badge-good'}`}>
            {lastMonthUnpaid.length > 0 ? `${lastMonthUnpaid.length} Pending` : 'All Settled'}
          </span>
        </div>

        {settleError && (
          <div className="banner banner-bad" role="alert">
            {settleError}
          </div>
        )}

        {lastMonthUnpaid.length === 0 ? (
          <div className="subcard">
            <p className="muted" style={{ margin: 0 }}>
              No unpaid Google Splits from last month.
            </p>
          </div>
        ) : (
          <div className="stack">
            {lastMonthUnpaid.map((item) => {
              const key = `${item.split.id}:${item.participant.id}`;
              const chosenBucket = settleBuckets[key] ?? item.split.bucket ?? 'Wants';
              const partialText = partialInputs[key] ?? '';
              const partialMinor = parseMajorToMinor(partialText);

              return (
                <article key={key} className="subcard">
                  <div className="row">
                    <div>
                      <strong>{item.participant.name}</strong>{' '}
                      <span className="muted">· {item.split.title}</span>
                      <div className="muted tabular-nums">
                        {formatDate(item.split.splitDate, settings.dateFormat)}
                        {item.split.note ? ` · ${item.split.note}` : ''}
                        {item.participant.upiId ? ` · ${item.participant.upiId}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong className="tabular-nums">
                        {formatMoney(item.remainingMinor, settings.currencySymbol)}
                      </strong>
                      {item.paidMinor > 0 && (
                        <div className="muted tabular-nums">
                          of {formatMoney(item.participant.shareMinor, settings.currencySymbol)} (
                          {formatMoney(item.paidMinor, settings.currencySymbol)} paid)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="btn-group">
                    <select
                      className="input"
                      style={{ maxWidth: 130 }}
                      aria-label={`Budget category for ${item.participant.name}`}
                      value={chosenBucket}
                      onChange={(e) =>
                        setSettleBuckets((prev) => ({
                          ...prev,
                          [key]: e.target.value as SpendBucket,
                        }))
                      }
                    >
                      <option value="Needs">Needs</option>
                      <option value="Wants">Wants</option>
                    </select>

                    <input
                      className="input tabular-nums"
                      style={{ maxWidth: 140 }}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="0.01"
                      placeholder={`Part (${settings.currencySymbol})`}
                      aria-label={`Partial amount for ${item.participant.name}`}
                      value={partialText}
                      onChange={(e) =>
                        setPartialInputs((prev) => ({ ...prev, [key]: e.target.value }))
                      }
                    />

                    <button
                      type="button"
                      className="btn btn-nowrap"
                      onClick={() =>
                        handleSettle(
                          item.split,
                          item.participant.id,
                          partialMinor,
                          item.remainingMinor,
                        )
                      }
                    >
                      Pay Part
                    </button>

                    <button
                      type="button"
                      className="btn btn-primary btn-nowrap"
                      onClick={() =>
                        handleSettle(
                          item.split,
                          item.participant.id,
                          item.remainingMinor,
                          item.remainingMinor,
                        )
                      }
                    >
                      Pay Full ({formatMoney(item.remainingMinor, settings.currencySymbol)})
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="workbench-split">
        <form className="card" onSubmit={handleSubmit} noValidate>
          <div className="row">
            <h2 className="h3">New Google Split</h2>
            {prefill && (
              <button
                type="button"
                className="btn btn-nowrap"
                onClick={() => {
                  onClearPrefill();
                  setTitle('');
                  setAmountText('');
                  setSourceType('Manual');
                  setSourceId(null);
                }}
              >
                Reset Pre-fill
              </button>
            )}
          </div>

          {prefill && (
            <div className="banner banner-good">
              <span>
                Pre-filled from {prefill.sourceType === 'FoodBill' ? 'Food Bill' : prefill.sourceType}:{' '}
                <strong>{prefill.title}</strong>
              </span>
              <button
                type="button"
                className="btn btn-sm btn-nowrap"
                onClick={() => {
                  onClearPrefill();
                  setTitle('');
                  setAmountText('');
                  setSourceType('Manual');
                  setSourceId(null);
                }}
              >
                Clear
              </button>
            </div>
          )}

          <div className="field">
            <label htmlFor="split-title" className="field-label">
              Expense Title (required)
            </label>
            <input
              id="split-title"
              className="input"
              type="text"
              required
              placeholder="e.g. Team Lunch or Petrol Trip"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="split-amount" className="field-label">
                Total Amount ({settings.currencySymbol}) (required)
              </label>
              <input
                id="split-amount"
                className="input tabular-nums"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="0.01"
                required
                placeholder="900"
                value={amountText}
                onChange={(e) => setAmountText(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="split-date" className="field-label">
                Split Date
              </label>
              <input
                id="split-date"
                className="input tabular-nums"
                type="date"
                value={splitDate}
                onChange={(e) => setSplitDate(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="field">
              <label htmlFor="split-bucket" className="field-label">
                Budget Category
              </label>
              <select
                id="split-bucket"
                className="input"
                value={bucket}
                onChange={(e) => setBucket(e.target.value as SpendBucket)}
              >
                <option value="Needs">Needs</option>
                <option value="Wants">Wants</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="split-your-upi" className="field-label">
                Your UPI ID (optional)
              </label>
              <input
                id="split-your-upi"
                className="input"
                type="text"
                placeholder="you@okaxis"
                value={yourUpiId}
                onChange={(e) => setYourUpiId(e.target.value)}
              />
            </div>
          </div>

          <div className="field">
            <label htmlFor="split-note" className="field-label">
              Note (optional)
            </label>
            <input
              id="split-note"
              className="input"
              type="text"
              placeholder="e.g. Dinner with team, shared cab"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <div className="field">
            <span className="field-label">Split Method</span>
            <div className="segmented" role="group" aria-label="Split Method">
              {(['Equal', 'Custom'] as SplitMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  className={`segmented-btn ${splitMode === mode ? 'active' : ''}`}
                  aria-pressed={splitMode === mode}
                  onClick={() => setSplitMode(mode)}
                >
                  {mode} Split
                </button>
              ))}
            </div>
          </div>

          <div className="subcard">
            <div className="row">
              <strong>Participants ({totalParticipantsCount})</strong>
              <button
                type="button"
                className="btn"
                onClick={() => setPeople((prev) => [...prev, makeDraftPerson()])}
              >
                + Add Person
              </button>
            </div>

            <div className="row">
              <label htmlFor="split-your-custom" className="field-label">
                You (Paid)
              </label>
              {splitMode === 'Equal' ? (
                <strong className="tabular-nums">
                  {formatMoney(equalShares[0] ?? 0, settings.currencySymbol)}
                </strong>
              ) : (
                <input
                  id="split-your-custom"
                  className="input tabular-nums"
                  style={{ maxWidth: 150 }}
                  type="number"
                  inputMode="decimal"
                  step="0.01"
                  min="0"
                  aria-label="Your custom share"
                  placeholder={`Share (${settings.currencySymbol})`}
                  value={yourCustomText}
                  onChange={(e) => setYourCustomText(e.target.value)}
                />
              )}
            </div>

            {people.map((person, idx) => (
              <div key={person.id} className="list-item">
                <div className="form-row-2">
                  <div className="field">
                    <label htmlFor={`person-name-${person.id}`} className="field-label">
                      Person {idx + 1} Name (required)
                    </label>
                    <input
                      id={`person-name-${person.id}`}
                      className="input"
                      type="text"
                      placeholder="e.g. Aarav"
                      value={person.name}
                      onChange={(e) =>
                        setPeople((prev) =>
                          prev.map((p) => (p.id === person.id ? { ...p, name: e.target.value } : p)),
                        )
                      }
                    />
                  </div>
                  <div className="field">
                    <label htmlFor={`person-upi-${person.id}`} className="field-label">
                      UPI ID / Note (optional)
                    </label>
                    <input
                      id={`person-upi-${person.id}`}
                      className="input"
                      type="text"
                      placeholder="aarav@okicici"
                      value={person.upiId}
                      onChange={(e) =>
                        setPeople((prev) =>
                          prev.map((p) => (p.id === person.id ? { ...p, upiId: e.target.value } : p)),
                        )
                      }
                    />
                  </div>
                </div>
                <div className="row">
                  {splitMode === 'Equal' ? (
                    <span className="muted tabular-nums">
                      Share:{' '}
                      <strong>
                        {formatMoney(equalShares[idx + 1] ?? 0, settings.currencySymbol)}
                      </strong>
                    </span>
                  ) : (
                    <div className="field" style={{ flex: 1 }}>
                      <label htmlFor={`person-share-${person.id}`} className="field-label">
                        Share ({settings.currencySymbol})
                      </label>
                      <input
                        id={`person-share-${person.id}`}
                        className="input tabular-nums"
                        type="number"
                        inputMode="decimal"
                        step="0.01"
                        min="0"
                        placeholder="0.00"
                        value={person.customAmountText}
                        onChange={(e) =>
                          setPeople((prev) =>
                            prev.map((p) =>
                              p.id === person.id ? { ...p, customAmountText: e.target.value } : p,
                            ),
                          )
                        }
                      />
                    </div>
                  )}
                  {people.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-danger-outline btn-nowrap"
                      onClick={() =>
                        setPeople((prev) => prev.filter((p) => p.id !== person.id))
                      }
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
            ))}

            {splitMode === 'Custom' && totalMinor > 0 && (
              <div className="row muted tabular-nums">
                <span>Allocated</span>
                <strong
                  style={{
                    color: customSharesSumMinor === totalMinor ? 'var(--success)' : 'var(--warning)',
                  }}
                >
                  {formatMoney(customSharesSumMinor, settings.currencySymbol)} /{' '}
                  {formatMoney(totalMinor, settings.currencySymbol)}
                </strong>
              </div>
            )}
          </div>

          {error && (
            <div className="banner banner-bad" role="alert">
              {error}
            </div>
          )}
          {feedback && (
            <div className="banner banner-good" role="status">
              {feedback}
            </div>
          )}

          <button type="submit" className="btn btn-primary btn-block-mobile">
            Create Google Split
          </button>
        </form>

        <section className="card">
          <h2 className="h3">Saved Google Splits</h2>
          {sortedSplits.length === 0 ? (
            <div className="subcard">
              <p className="muted" style={{ margin: 0 }}>
                No expense splits yet. Create one on the left or click &ldquo;Google Split&rdquo; on
                any food bill, petrol expense, bill, or spend entry.
              </p>
            </div>
          ) : (
            <div className="stack">
              {sortedSplits.map((split) => {
                const participants = parseSplitParticipants(split.participantsJson);
                const selfEntry = participants.find((p) => p.isSelf);
                const others = participants.filter((p) => !p.isSelf);
                const allSettled =
                  others.length > 0 && others.every((p) => getParticipantRemainingMinor(p) === 0);
                const receiverUpi = selfEntry?.upiId;

                return (
                  <article key={split.id} className="subcard">
                    <div className="row">
                      <div>
                        <strong>{split.title}</strong>
                        <div className="muted tabular-nums">
                          {formatDate(split.splitDate, settings.dateFormat)} · {split.splitMode} split ·{' '}
                          {split.bucket ?? 'Wants'}
                          {split.sourceType !== 'Manual' ? ` · ${split.sourceType}` : ''}
                        </div>
                        {split.note && <div className="muted">{split.note}</div>}
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <strong className="tabular-nums">
                          {formatMoney(split.totalAmountMinor, settings.currencySymbol)}
                        </strong>
                        <div>
                          <span className={`badge ${allSettled ? 'badge-good' : 'badge-warn'}`}>
                            {allSettled ? 'All Settled' : 'Pending'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="stack-tight">
                      {participants.map((p) => {
                        const paidMinor = getParticipantPaidMinor(p);
                        const remainingMinor = getParticipantRemainingMinor(p);
                        const key = `${split.id}:${p.id}`;
                        const partialText = partialInputs[key] ?? '';
                        const partialMinor = parseMajorToMinor(partialText);

                        return (
                          <div key={p.id} className="list-item list-item-row">
                            <div className="list-item-main">
                              <div>
                                <strong>{p.name}</strong>
                                {p.upiId && !p.isSelf && (
                                  <span className="muted"> · {p.upiId}</span>
                                )}
                              </div>
                              <div className="muted tabular-nums">
                                {p.isSelf
                                  ? 'Your share'
                                  : remainingMinor === 0
                                    ? 'Paid back'
                                    : paidMinor > 0
                                      ? `Paid ${formatMoney(paidMinor, settings.currencySymbol)} · ${formatMoney(remainingMinor, settings.currencySymbol)} left`
                                      : 'Owes you'}
                              </div>
                            </div>

                            <div className="list-item-actions">
                              <strong className="tabular-nums">
                                {formatMoney(p.shareMinor, settings.currencySymbol)}
                              </strong>
                              {!p.isSelf && remainingMinor > 0 && (
                                <div className="split-settle-bar">
                                  {receiverUpi && (
                                    <a
                                      className="btn btn-sm btn-nowrap"
                                      href={buildUpiPaymentUrl({
                                        upiId: receiverUpi,
                                        name: p.name,
                                        amountMinor: remainingMinor,
                                        note: `Google Split: ${split.title}`,
                                        currencyCode: settings.currencyCode,
                                      })}
                                    >
                                      GPay / UPI
                                    </a>
                                  )}
                                  <div className="btn-group" style={{ gap: 6 }}>
                                    <input
                                      className="input tabular-nums"
                                      style={{ maxWidth: 96, minHeight: 38 }}
                                      type="number"
                                      inputMode="decimal"
                                      step="0.01"
                                      min="0.01"
                                      placeholder="Part"
                                      aria-label={`Partial payment for ${p.name}`}
                                      value={partialText}
                                      onChange={(e) =>
                                        setPartialInputs((prev) => ({
                                          ...prev,
                                          [key]: e.target.value,
                                        }))
                                      }
                                    />
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-nowrap"
                                      onClick={() =>
                                        handleSettle(split, p.id, partialMinor, remainingMinor)
                                      }
                                    >
                                      Pay Part
                                    </button>
                                    <button
                                      type="button"
                                      className="btn btn-sm btn-primary btn-nowrap"
                                      onClick={() =>
                                        handleSettle(split, p.id, remainingMinor, remainingMinor)
                                      }
                                    >
                                      Pay Full
                                    </button>
                                  </div>
                                </div>
                              )}
                              {!p.isSelf && remainingMinor === 0 && (
                                <span className="badge badge-good">Settled</span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn"
                        onClick={() => void handleShareOrCopy(split)}
                      >
                        {copiedSplitId === split.id
                          ? 'Copied Split Summary'
                          : 'Copy / Share Google Split'}
                      </button>

                      {confirmDeleteId === split.id ? (
                        <div className="btn-group" style={{ gap: 6 }}>
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => {
                              onDeleteSplit(split.id);
                              setConfirmDeleteId(null);
                            }}
                          >
                            Confirm Delete
                          </button>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          className="btn btn-danger-outline"
                          onClick={() => setConfirmDeleteId(split.id)}
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
