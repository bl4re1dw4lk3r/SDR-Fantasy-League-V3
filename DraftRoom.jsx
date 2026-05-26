import { useState, useEffect, useCallback } from 'react';
import { IconRefresh, IconCheck } from '@tabler/icons-react';
import { BDMS, REPS, CATEGORIES, BDM_COLORS, CAT_STYLE } from '../constants';
import { isPickValid, getRepCategory, getRosterSlots } from '../scoring';
import { getPicks, addPick, updateWeekPickIdx, completeDraft, resetDraft } from '../db';
import { CatBadge, DotBadge } from './shared';

const TOTAL_PICKS = BDMS.length * 4; // 20

export default function DraftRoom({ week, onDraftComplete, onPicksChange }) {
  const [picks, setPicks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [resetConfirm, setResetConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!week) return;
    const data = await getPicks(week.id);
    setPicks(data);
    setLoading(false);
  }, [week]);

  useEffect(() => { load(); }, [load]);

  // Realtime is handled in App; parent passes onPicksChange to trigger reload
  useEffect(() => {
    if (onPicksChange) onPicksChange(load);
  }, [onPicksChange, load]);

  if (!week) return <div className="loading">Loading draft…</div>;

  const draftOrder = week.draft_order || [];
  const pickIdx = picks.length; // use actual picks count as source of truth
  const isDraftComplete = week.draft_complete;

  const currentPickerIdx = pickIdx < TOTAL_PICKS ? Math.floor(pickIdx / 1) % draftOrder.length : -1;
  // Each BDM picks once per round, snake-style is NOT used here — BDMs pick in order 5 times each
  // Actually looking at the spec: 5 BDMs * 4 picks each = 20 total, draft order repeats 4 times
  const currentBDM = pickIdx < TOTAL_PICKS ? draftOrder[pickIdx % draftOrder.length] : null;
  const round = pickIdx < TOTAL_PICKS ? Math.floor(pickIdx / draftOrder.length) + 1 : 4;

  const takenReps = new Set(picks.map(p => p.rep_name));

  const myPicks = (bdm) => picks.filter(p => p.bdm_name === bdm);

  async function handlePick(rep) {
    if (!currentBDM || saving || isDraftComplete) return;
    const myCurrentPicks = myPicks(currentBDM);
    if (!isPickValid(rep.category, myCurrentPicks)) return;
    if (takenReps.has(rep.name)) return;

    setSaving(true);
    try {
      await addPick(week.id, currentBDM, rep.name, pickIdx);
      const newPickIdx = pickIdx + 1;
      await updateWeekPickIdx(week.id, newPickIdx);
      if (newPickIdx >= TOTAL_PICKS) {
        await completeDraft(week.id);
        onDraftComplete && onDraftComplete();
      }
      await load();
    } finally {
      setSaving(false);
    }
  }

  async function handleReset() {
    if (!resetConfirm) { setResetConfirm(true); return; }
    setSaving(true);
    try {
      await resetDraft(week.id);
      setPicks([]);
      setResetConfirm(false);
      onDraftComplete && onDraftComplete('reset');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="loading">Loading draft…</div>;

  return (
    <div>
      {/* Header row */}
      <div className="draft-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="week-badge">Week {week.week_number}</span>
          <span style={{ color: 'var(--color-text-secondary)', fontSize: 13 }}>
            {isDraftComplete ? 'Draft locked' : `Pick ${Math.min(pickIdx + 1, TOTAL_PICKS)} of ${TOTAL_PICKS} · Round ${round}`}
          </span>
        </div>
        <div className="reset-confirm-row">
          {resetConfirm && (
            <span style={{ fontSize: 12, color: 'var(--color-text-danger)' }}>Sure? This clears all picks.</span>
          )}
          <button
            className={`btn ${resetConfirm ? 'btn-danger' : 'btn-ghost'}`}
            onClick={handleReset}
            disabled={saving}
          >
            <IconRefresh size={14} />
            {resetConfirm ? 'Confirm reset' : 'Reset draft'}
          </button>
          {resetConfirm && (
            <button className="btn btn-ghost" onClick={() => setResetConfirm(false)}>Cancel</button>
          )}
        </div>
      </div>

      {/* On the clock / locked banner */}
      {isDraftComplete ? (
        <div className="draft-locked-banner">
          <IconCheck size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
          Draft locked — all 20 picks made. Head to Data Entry to record scores.
        </div>
      ) : currentBDM ? (
        <div
          className="on-the-clock"
          style={{
            background: BDM_COLORS[currentBDM]?.light,
            color: BDM_COLORS[currentBDM]?.text,
          }}
        >
          <div>
            <div className="otc-label">On the clock</div>
            <div className="otc-name">{currentBDM}</div>
          </div>
          <div style={{ marginLeft: 'auto', fontSize: 12, opacity: 0.7 }}>
            Pick {myPicks(currentBDM).length + 1} of 4
          </div>
        </div>
      ) : null}

      {/* Draft order strip */}
      <div className="draft-order-strip">
        {draftOrder.map((bdm, i) => {
          const isCurrent = !isDraftComplete && bdm === currentBDM;
          const c = BDM_COLORS[bdm] || {};
          return (
            <span
              key={bdm}
              className={`draft-order-pill ${isCurrent ? 'current' : ''}`}
              style={{
                background: isCurrent ? c.light : 'var(--color-background-primary)',
                color: isCurrent ? c.text : 'var(--color-text-secondary)',
                borderColor: isCurrent ? c.main : 'var(--color-border-tertiary)',
              }}
            >
              {i + 1}. {bdm}
            </span>
          );
        })}
      </div>

      {/* Player pool */}
      {!isDraftComplete && (
        <div className="card player-pool">
          {CATEGORIES.map(cat => {
            const reps = REPS.filter(r => r.category === cat);
            const myCurrentPicks = currentBDM ? myPicks(currentBDM) : [];
            const catEligible = currentBDM ? isPickValid(cat, myCurrentPicks) : false;

            return (
              <div key={cat}>
                <div className="pool-section-title">
                  <span className="dot" style={{ background: CAT_STYLE[cat]?.dot }} />
                  {cat}
                  <span style={{ fontWeight: 400, color: 'var(--color-text-tertiary)' }}>
                    ({reps.filter(r => !takenReps.has(r.name)).length} available)
                  </span>
                </div>
                <div className="rep-grid">
                  {reps.map(rep => {
                    const taken = takenReps.has(rep.name);
                    const ineligible = !taken && !catEligible;
                    return (
                      <div
                        key={rep.name}
                        className={`rep-card ${taken ? 'rep-card--taken' : ''} ${ineligible ? 'rep-card--ineligible' : ''}`}
                        onClick={() => !taken && !ineligible && !saving && handlePick(rep)}
                      >
                        <DotBadge category={rep.category} />
                        <span className="rep-name">{rep.name}</span>
                        {ineligible && !taken && (
                          <span className="not-eligible-badge">ineligible</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* BDM panels */}
      <div className="bdm-panels">
        {draftOrder.map(bdm => {
          const bdmPicks = myPicks(bdm);
          const slots = getRosterSlots(bdmPicks);
          const isCurrent = !isDraftComplete && bdm === currentBDM;
          const c = BDM_COLORS[bdm] || {};
          return (
            <div
              key={bdm}
              className={`bdm-panel ${isCurrent ? 'current-picker' : ''}`}
              style={isCurrent ? { borderColor: c.main } : {}}
            >
              <span className="bdm-label" style={{ color: c.main }}>{bdm}</span>
              <div className="bdm-slots">
                {slots.map((slot, i) => (
                  <div key={i} className={`bdm-slot ${slot.rep ? 'filled' : ''}`}>
                    <span className="slot-label">{slot.label}</span>
                    {slot.rep ? (
                      <>
                        <DotBadge category={getRepCategory(slot.rep)} />
                        <span>{slot.rep.split(' ')[0]}</span>
                      </>
                    ) : (
                      <span style={{ opacity: 0.4 }}>—</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
