import { useState, useEffect, useCallback } from 'react';
import { IconUpload, IconLock } from '@tabler/icons-react';
import { BDMS, REPS, BDM_COLORS, CAT_STYLE } from '../constants';
import { calcScore, teamPts } from '../scoring';
import { getPicks, getScores, upsertScore, advanceWeek } from '../db';
import { CatBadge } from './shared';
import CsvUploadModal from './CsvUploadModal';

const SCORING_RULES = [
  '500+ dials (Outreach) → 10 pts',
  '800+ dials (Nooks) → 10 pts',
  'Meeting booked → 10 pts each',
  'Opp Cat A → 20 pts each',
  'Opp Cat B High → 15 pts each',
  'Opp Cat B Low → 10 pts each',
  'MSA signed → 25 pts each',
];

export default function DataEntry({ week, season, allWeeks, onWeekAdvanced, onScoresChange }) {
  const [picks, setPicks] = useState([]);
  const [scoreMap, setScoreMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [csvModal, setCsvModal] = useState(null); // 'salesforce' | 'outreach' | null
  const [advanceConfirm, setAdvanceConfirm] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!week) return;
    const [p, s] = await Promise.all([getPicks(week.id), getScores(week.id)]);
    setPicks(p);
    const sm = {};
    for (const sc of s) sm[sc.rep_name] = sc;
    setScoreMap(sm);
    setLoading(false);
  }, [week]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (onScoresChange) onScoresChange(load);
  }, [onScoresChange, load]);

  if (!week?.draft_complete) {
    return (
      <div className="disabled-overlay-msg">
        <IconLock size={20} style={{ marginBottom: 8, display: 'block', margin: '0 auto 8px' }} />
        Complete the draft first to enter scores.
      </div>
    );
  }

  if (loading) return <div className="loading">Loading scores…</div>;

  async function handleScoreChange(repName, field, value) {
    const current = scoreMap[repName] || {};
    const updated = { ...current, [field]: parseInt(value, 10) || 0 };
    setScoreMap(prev => ({ ...prev, [repName]: updated }));
    await upsertScore(week.id, repName, { [field]: parseInt(value, 10) || 0 });
  }

  async function handleToolChange(repName, tool) {
    const current = scoreMap[repName] || {};
    const updated = { ...current, tool };
    setScoreMap(prev => ({ ...prev, [repName]: updated }));
    await upsertScore(week.id, repName, { tool });
  }

  async function handleAdvanceWeek() {
    if (!advanceConfirm) { setAdvanceConfirm(true); return; }
    setSaving(true);
    try {
      // Calculate new draft order: highest pts first
      const standings = BDMS.map(bdm => ({
        bdm,
        pts: teamPts(bdm, picks, scoreMap),
      })).sort((a, b) => b.pts - a.pts);

      const newOrder = standings.map(s => s.bdm);
      const newWeekNum = week.week_number + 1;
      await advanceWeek(season.id, newWeekNum, newOrder);
      setAdvanceConfirm(false);
      onWeekAdvanced && onWeekAdvanced(newWeekNum);
    } finally {
      setSaving(false);
    }
  }

  const isLastWeek = week.week_number >= 4;

  return (
    <div>
      {/* Scoring rules banner */}
      <div className="scoring-rules-banner">
        <strong>Scoring rules:</strong>
        <div className="rules-grid">
          {SCORING_RULES.map(r => <span key={r}>· {r}</span>)}
        </div>
      </div>

      {/* CSV upload buttons */}
      <div className="csv-upload-row">
        <button className="btn btn-ghost" onClick={() => setCsvModal('salesforce')}>
          <IconUpload size={14} />
          Upload Salesforce CSV
        </button>
        <button className="btn btn-ghost" onClick={() => setCsvModal('outreach')}>
          <IconUpload size={14} />
          Upload Outreach CSV
        </button>
      </div>

      {/* BDM entry blocks */}
      {BDMS.map(bdm => {
        const bdmPicks = picks.filter(p => p.bdm_name === bdm);
        const total = bdmPicks.reduce((sum, p) => sum + calcScore(scoreMap[p.rep_name]), 0);
        const c = BDM_COLORS[bdm] || {};

        return (
          <div className="bdm-entry-block" key={bdm}>
            <div className="bdm-entry-header">
              <span style={{ fontWeight: 700, color: c.main, fontSize: 14 }}>{bdm}</span>
              <span style={{ fontWeight: 800, fontSize: 16, color: c.main }}>{total} pts</span>
            </div>
            <div style={{ overflowX: 'auto' }}>
              <table className="entry-table">
                <thead>
                  <tr>
                    <th>Rep</th>
                    <th>Category</th>
                    <th>Tool</th>
                    <th>Calls</th>
                    <th>Meets</th>
                    <th>Opp A</th>
                    <th>Opp B Hi</th>
                    <th>Opp B Lo</th>
                    <th>MSAs</th>
                    <th>Pts</th>
                  </tr>
                </thead>
                <tbody>
                  {bdmPicks.map(pick => {
                    const rep = REPS.find(r => r.name === pick.rep_name);
                    const sc = scoreMap[pick.rep_name] || {};
                    const pts = calcScore(sc);
                    return (
                      <tr key={pick.rep_name}>
                        <td style={{ fontWeight: 500 }}>{pick.rep_name}</td>
                        <td>
                          <CatBadge category={rep?.category || ''} />
                        </td>
                        <td>
                          <select
                            value={sc.tool || 'outreach'}
                            onChange={e => handleToolChange(pick.rep_name, e.target.value)}
                          >
                            <option value="outreach">Outreach</option>
                            <option value="nooks">Nooks</option>
                          </select>
                        </td>
                        {['calls', 'meetings', 'opp_a', 'opp_b_high', 'opp_b_low', 'msas'].map(field => (
                          <td key={field}>
                            <input
                              type="number"
                              min="0"
                              value={sc[field] || 0}
                              onChange={e => handleScoreChange(pick.rep_name, field, e.target.value)}
                            />
                          </td>
                        ))}
                        <td className="pts-cell" style={{ color: c.main }}>{pts}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        );
      })}

      {/* Advance week button */}
      {!isLastWeek && (
        <div className="advance-week-row" style={{ gap: 8, display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
          {advanceConfirm && (
            <>
              <span style={{ fontSize: 12, color: 'var(--color-text-warning)' }}>
                This locks Week {week.week_number} and opens Week {week.week_number + 1}.
              </span>
              <button className="btn btn-ghost" onClick={() => setAdvanceConfirm(false)}>Cancel</button>
            </>
          )}
          <button
            className={`btn ${advanceConfirm ? 'btn-success' : 'btn-primary'}`}
            onClick={handleAdvanceWeek}
            disabled={saving}
          >
            <IconLock size={14} />
            {advanceConfirm
              ? `Confirm — open Week ${week.week_number + 1}`
              : `Lock week & open Week ${week.week_number + 1} draft`}
          </button>
        </div>
      )}

      {isLastWeek && (
        <div style={{ textAlign: 'right', marginTop: '1rem', fontSize: 13, color: 'var(--color-text-secondary)' }}>
          Week 4 is the final week. Season ends here — check the Leaderboard for results.
        </div>
      )}

      {/* CSV Upload Modal */}
      {csvModal && (
        <CsvUploadModal
          source={csvModal}
          weekId={week.id}
          weekPicks={picks}
          onClose={() => setCsvModal(null)}
          onUpdated={load}
        />
      )}
    </div>
  );
}
