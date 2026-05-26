import { useState, useEffect, useCallback } from 'react';
import { IconLock } from '@tabler/icons-react';
import { BDMS, REPS, BDM_COLORS, CAT_STYLE } from '../constants';
import { calcScore } from '../scoring';
import { getPicks, getScores } from '../db';
import { CatBadge } from './shared';

function StatChip({ label, value, highlight }) {
  if (!value) return null;
  return (
    <span className="chip" style={highlight ? { background: '#dcfce7', color: '#166534' } : {}}>
      {label}: {value}
    </span>
  );
}

function PlayerCard({ pick, score, bdmColor }) {
  const rep = REPS.find(r => r.name === pick.rep_name);
  const sc = score || {};
  const pts = calcScore(sc);
  const tool = sc.tool || 'outreach';
  const threshold = tool === 'nooks' ? 800 : 500;
  const callsHit = (sc.calls || 0) >= threshold;

  return (
    <div className="player-card">
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
        <CatBadge category={rep?.category || ''} />
      </div>
      <div className="pc-name">{pick.rep_name}</div>
      <div className="pc-pts" style={{ color: bdmColor }}>{pts} pts</div>
      <div className="pc-chips">
        {callsHit && (
          <span className="chip" style={{ background: '#dcfce7', color: '#166534' }}>
            {sc.calls} dials ✓
          </span>
        )}
        {!callsHit && sc.calls > 0 && (
          <span className="chip">{sc.calls} dials</span>
        )}
        {sc.meetings > 0 && <span className="chip">{sc.meetings} meets</span>}
        {sc.opp_a > 0 && <span className="chip">{sc.opp_a}x Opp-A</span>}
        {sc.opp_b_high > 0 && <span className="chip">{sc.opp_b_high}x Opp-B Hi</span>}
        {sc.opp_b_low > 0 && <span className="chip">{sc.opp_b_low}x Opp-B Lo</span>}
        {sc.msas > 0 && <span className="chip" style={{ background: '#fef9c3', color: '#854d0e' }}>{sc.msas}x MSA</span>}
        {pts === 0 && <span className="no-scores">No scores yet</span>}
      </div>
    </div>
  );
}

export default function TeamSheet({ week, onScoresChange }) {
  const [filter, setFilter] = useState('all');
  const [picks, setPicks] = useState([]);
  const [scoreMap, setScoreMap] = useState({});
  const [loading, setLoading] = useState(true);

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
        <IconLock size={20} style={{ display: 'block', margin: '0 auto 8px' }} />
        Complete the draft to view team sheets.
      </div>
    );
  }

  if (loading) return <div className="loading">Loading teams…</div>;

  const visibleBDMs = filter === 'all' ? BDMS : [filter];

  return (
    <div>
      <div className="team-filter-row">
        <button
          className={`filter-btn ${filter === 'all' ? 'active' : ''}`}
          onClick={() => setFilter('all')}
        >
          All teams
        </button>
        {BDMS.map(bdm => (
          <button
            key={bdm}
            className={`filter-btn ${filter === bdm ? 'active' : ''}`}
            onClick={() => setFilter(bdm)}
            style={filter === bdm ? {} : { borderColor: BDM_COLORS[bdm]?.main, color: BDM_COLORS[bdm]?.main }}
          >
            {bdm}
          </button>
        ))}
      </div>

      {visibleBDMs.map(bdm => {
        const bdmPicks = picks.filter(p => p.bdm_name === bdm);
        const total = bdmPicks.reduce((sum, p) => sum + calcScore(scoreMap[p.rep_name]), 0);
        const c = BDM_COLORS[bdm] || {};

        return (
          <div className="squad-block" key={bdm}>
            <div className="squad-header">
              <span className="squad-bdm-name" style={{ color: c.main }}>{bdm}'s Squad</span>
              <span className="squad-pts" style={{ color: c.main }}>{total} pts</span>
            </div>
            <div className="player-grid">
              {bdmPicks.map(pick => (
                <PlayerCard
                  key={pick.rep_name}
                  pick={pick}
                  score={scoreMap[pick.rep_name]}
                  bdmColor={c.main}
                />
              ))}
              {bdmPicks.length === 0 && (
                <div className="empty-state" style={{ gridColumn: '1/-1' }}>No picks yet</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
