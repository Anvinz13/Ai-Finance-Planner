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
    setFeedback('Google Split created! Share the split summary or track payments below.');
  };

  const handleSettle = (
    split: ExpenseSplit,
    participantId: string,
    amountMinor: number,
    remainingMinor: number,
  ) => {
    if (amountMinor <= 0 || amountMinor > remainingMinor) {
      setSettleError(
        `Enter an amount between ${formatMoney(100, settings.currencySymbol)} (or 0.01) and ${formatMoney(remainingMinor, settings.currencySymbol)}.`,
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
    <>
      <section className="card card-span-full">
        <div className="row">
          <div>
            <strong>Google Split</strong>
            <div className="muted">
              Split expenses equally or by custom amounts, send Google Pay / UPI requests, and track
              who has settled.
            </div>
          </div>
          <span className="badge badge-good">GPay / UPI Ready</span>
        </div>

        <div className="metric-grid-3">
          <div className="metric-tile">
            <span className="muted">Active Splits</span>
            <strong className="metric-value">{overview.activeCount}</strong>
          </div>
          <div className="metric-tile">
            <span className="muted">Pending to Collect</span>
            <strong className="metric-value">
              {formatMoney(overview.pendingCollectMinor, settings.currencySymbol)}
            </strong>
          </div>
          <div className="metric-tile">
            <span className="muted">All Settled</span>
            <strong className="metric-value">{overview.settledCount}</strong>
          </div>
        </div>
      </section>

      <section className="card" aria-label="Last Month's Splits">
        <div className="row">
          <div>
            <strong>Last Month&apos;s Splits</strong>
            <div className="muted">
              Settle unpaid splits from last month (full or partial). Payments deduct from Needs/Wants
              and count toward last month&apos;s total.
            </div>
          </div>
          <span className={`badge ${lastMonthUnpaid.length > 0 ? 'badge-warn' : 'badge-good'}`}>
            {lastMonthUnpaid.length > 0 ? `${lastMonthUnpaid.length} Pending` : 'All Settled'}
          </span>
        </div>

        {settleError && (
          <div className="banner badge-bad" role="alert">
            {settleError}
          </div>
        )}

        {lastMonthUnpaid.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No unpaid Google Splits from last month.
          </p>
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
                      <div className="muted">
                        {formatDate(item.split.splitDate, settings.dateFormat)}
                        {item.split.note ? ` · ${item.split.note}` : ''}
                        {item.participant.upiId ? ` · ${item.participant.upiId}` : ''}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatMoney(item.remainingMinor, settings.currencySymbol)}</strong>
                      {item.paidMinor > 0 && (
                        <div className="muted">
                          of {formatMoney(item.participant.shareMinor, settings.currencySymbol)} (
                          {formatMoney(item.paidMinor, settings.currencySymbol)} paid)
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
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
                      className="input"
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
                      className="btn btn-sm btn-nowrap"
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
                      className="btn btn-sm btn-primary btn-nowrap"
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

      <form className="card" onSubmit={handleSubmit}>
        <div className="row">
          <strong>New Google Split</strong>
          {prefill && (
            <button
              type="button"
              className="btn btn-sm"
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
          <div className="banner badge-good">
            Pre-filled from {prefill.sourceType === 'FoodBill' ? 'Food Bill' : prefill.sourceType}:{' '}
            <strong>{prefill.title}</strong>
          </div>
        )}

        <label className="field">
          <span className="muted">Expense Title *</span>
          <input
            className="input"
            type="text"
            placeholder="e.g. Team Lunch or Petrol Trip"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </label>

        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Total Amount ({settings.currencySymbol}) *</span>
            <input
              className="input"
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0.01"
              placeholder={`e.g. 900 (${settings.currencySymbol})`}
              value={amountText}
              onChange={(e) => setAmountText(e.target.value)}
            />
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Split Date</span>
            <input
              className="input"
              type="date"
              value={splitDate}
              onChange={(e) => setSplitDate(e.target.value)}
            />
          </label>
        </div>

        <div className="row">
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Budget Category</span>
            <select
              className="input"
              value={bucket}
              onChange={(e) => setBucket(e.target.value as SpendBucket)}
            >
              <option value="Needs">Needs</option>
              <option value="Wants">Wants</option>
            </select>
          </label>
          <label className="field" style={{ flex: 1 }}>
            <span className="muted">Your UPI ID (optional)</span>
            <input
              className="input"
              type="text"
              placeholder="you@okaxis"
              value={yourUpiId}
              onChange={(e) => setYourUpiId(e.target.value)}
            />
          </label>
        </div>

        <label className="field">
          <span className="muted">Note (optional)</span>
          <input
            className="input"
            type="text"
            placeholder="e.g. Dinner with team, shared cab"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </label>

        <div>
          <span className="muted">Split Method</span>
          <div className="pill-row" style={{ marginTop: 6 }}>
            {(['Equal', 'Custom'] as SplitMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                className={`pill ${splitMode === mode ? 'selected' : ''}`}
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
              className="btn btn-sm"
              onClick={() => setPeople((prev) => [...prev, makeDraftPerson()])}
            >
              + Add Person
            </button>
          </div>

          <div className="row">
            <span>You (Paid)</span>
            {splitMode === 'Equal' ? (
              <strong>
                {formatMoney(equalShares[0] ?? 0, settings.currencySymbol)}
              </strong>
            ) : (
              <input
                className="input"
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
            <div key={person.id} className="split-person-box">
              <div className="row">
                <label className="field" style={{ flex: 1 }}>
                  <span className="muted">Person {idx + 1} Name *</span>
                  <input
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
                </label>
                <label className="field" style={{ flex: 1 }}>
                  <span className="muted">UPI ID / Note (optional)</span>
                  <input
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
                </label>
              </div>
              <div className="row">
                {splitMode === 'Equal' ? (
                  <span className="muted">
                    Share:{' '}
                    <strong>
                      {formatMoney(equalShares[idx + 1] ?? 0, settings.currencySymbol)}
                    </strong>
                  </span>
                ) : (
                  <label className="field" style={{ flex: 1 }}>
                    <span className="muted">Share ({settings.currencySymbol})</span>
                    <input
                      className="input"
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
                  </label>
                )}
                {people.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-nowrap"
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
            <div className="row muted">
              <span>Allocated</span>
              <strong
                style={{
                  color: customSharesSumMinor === totalMinor ? 'var(--good)' : 'var(--warn)',
                }}
              >
                {formatMoney(customSharesSumMinor, settings.currencySymbol)} /{' '}
                {formatMoney(totalMinor, settings.currencySymbol)}
              </strong>
            </div>
          )}
        </div>

        {error && (
          <div className="banner badge-bad" role="alert">
            {error}
          </div>
        )}
        {feedback && (
          <div className="banner badge-good" role="status">
            {feedback}
          </div>
        )}

        <button type="submit" className="btn btn-primary">
          Create Google Split
        </button>
      </form>

      <section className="card">
        <strong>Saved Google Splits</strong>
        {sortedSplits.length === 0 ? (
          <p className="muted" style={{ margin: 0 }}>
            No expense splits yet. Create one above or click &ldquo;Google Split&rdquo; on any food
            bill, petrol expense, bill, or spend entry.
          </p>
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
                      <div className="muted">
                        {formatDate(split.splitDate, settings.dateFormat)} · {split.splitMode} split ·{' '}
                        {split.bucket ?? 'Wants'}
                        {split.sourceType !== 'Manual' ? ` · ${split.sourceType}` : ''}
                      </div>
                      {split.note && <div className="muted">{split.note}</div>}
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <strong>{formatMoney(split.totalAmountMinor, settings.currencySymbol)}</strong>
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
                        <div key={p.id} className="list-item list-item-stackable">
                          <div className="list-item-main">
                            <div>
                              <strong>{p.name}</strong>
                              {p.upiId && !p.isSelf && (
                                <span className="muted"> · {p.upiId}</span>
                              )}
                            </div>
                            <div className="muted">
                              {p.isSelf
                                ? 'Your share'
                                : remainingMinor === 0
                                  ? 'Paid back'
                                  : paidMinor > 0
                                    ? `Paid ${formatMoney(paidMinor, settings.currencySymbol)} · ${formatMoney(remainingMinor, settings.currencySymbol)} left`
                                    : 'Owes you'}
                            </div>
                          </div>

                          <div className="list-item-actions" style={{ flexWrap: 'wrap' }}>
                            <strong>{formatMoney(p.shareMinor, settings.currencySymbol)}</strong>
                            {!p.isSelf && remainingMinor > 0 && (
                              <>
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
                                <input
                                  className="input"
                                  style={{ maxWidth: 100 }}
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
                              </>
                            )}
                            {!p.isSelf && remainingMinor === 0 && (
                              <span className="badge badge-good">Settled ✓</span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="row" style={{ flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void handleShareOrCopy(split)}
                    >
                      {copiedSplitId === split.id
                        ? 'Copied Split Summary ✓'
                        : 'Copy / Share Google Split'}
                    </button>

                    {confirmDeleteId === split.id ? (
                      <div className="row" style={{ gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => {
                            onDeleteSplit(split.id);
                            setConfirmDeleteId(null);
                          }}
                        >
                          Confirm Delete
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => setConfirmDeleteId(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-sm"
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
    </>
  );
}
