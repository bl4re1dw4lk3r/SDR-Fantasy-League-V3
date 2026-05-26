import { useState, useEffect, useCallback } from 'react';
import { BDMS, BDM_COLORS, CAT_STYLE, REPS } from '../constants';
import { calcScore, teamPts } from '../scoring';
import { getPicks, getScores } from '../db';

function getCatFromPick(pick) {
  const rep = REPS.find(r => r.name === pick.rep_name);
  return rep?.category || 'Ramped';
}

function RankCircle({ rank }) {
  const cls = rank === 1 ? 'rank-1' : rank === 2 ? 'rank-2' : rank === 3 ? 'rank-3' : 'rank-other';
  const label = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : rank;
  return <div className={`rank-circle ${cls}`}>{label}</div>;
}

function RepChip({ repName, category }) {
  const s = CAT_STYLE[category] || {};
  const first = repName.split(' ')[0];
  return (
    <span className="chip" style={{ background: s.bg, color: s.col }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, display: 'inline-block', flexShrink: 0 }} />
      {first}
    </span>
  );
}

function WeekStandings({ picks, scoreMap }) {
  const standings = BDMS.map(bdm => {
    const bdmPicks = picks.filter(p => p.bdm_name === bdm);
    const pts = bdmPicks.reduce((sum, p) => sum + calcScore(scoreMap[p.rep_name]), 0);
    return { bdm, pts, bdmPicks };
  }).sort((a, b) => b.pts - a.pts);

  const leader = standings[0]?.pts || 0;

  return (
    <div>
      {standings.map((row, i) => {
        const c = BDM_COLORS[row.bdm] || {};
        const rank = i + 1;
        const pct = leader > 0 ? Math.round((row.pts / leader) * 100) : 0;

        return (
          <div className="leaderboard-row" key={row.bdm}>
            <div className="lb-top-row">
              <RankCircle rank={rank} />
              <span className="lb-bdm-name" style={{ color: c.main }}>{row.bdm}</span>
              <div className="lb-roster">
                {row.bdmPicks.map(p => (
                  <RepChip key={p.rep_name} repName={p.rep_name} category={getCatFromPick(p)} />
                ))}
                {row.bdmPicks.length === 0 && (
                  <span style={{ color: 'var(--color-text-tertiary)', fontSize: 12 }}>No picks yet</span>
                )}
              </div>
              <span className="lb-pts" style={{ color: c.main }}>{row.pts}</span>
            </div>
            {leader > 0 && (
              <div className="lb-progress">
                <div className="lb-progress-bar" style={{ width: `${pct}%`, background: c.main }} />
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function Leaderboard({ week, allWeeks, onStandingsChange }) {
  const [weekData, setWeekData] = useState({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!allWeeks?.length) { setLoading(false); return; }
    const results = {};
    await Promise.all(allWeeks.map(async w => {
      const [picks, scores] = await Promise.all([getPicks(w.id), getScores(w.id)]);
      const sm = {};
      for (const sc of scores) sm[sc.rep_name] = sc;
      results[w.id] = { picks, scoreMap: sm };
    }));
    setWeekData(results);
    setLoading(false);
  }, [allWeeks]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (onStandingsChange) onStandingsChange(load);
  }, [onStandingsChange, load]);

  if (loading) return <div className="loading">Loading leaderboard…</div>;
  if (!week) return <div className="empty-state">No active week found.</div>;

  const currentData = weekData[week.id] || { picks: [], scoreMap: {} };

  const completedWeeks = allWeeks.filter(w => w.draft_complete && weekData[w.id]);
  const showSeasonTotal = completedWeeks.length > 1 ||
    (completedWeeks.length === 1 && completedWeeks[0].id !== week.id);

  const seasonTotals = BDMS.map(bdm => {
    const total = completedWeeks.reduce((sum, w) => {
      const d = weekData[w.id] || { picks: [], scoreMap: {} };
      return sum + teamPts(bdm, d.picks, d.scoreMap);
    }, 0);
    return { bdm, total };
  }).sort((a, b) => b.total - a.total);

  const seasonLeader = seasonTotals[0]?.total || 0;

  return (
    <div>
      <div className="section-title">Week {week.week_number} standings</div>
      <WeekStandings picks={currentData.picks} scoreMap={currentData.scoreMap} />

      {showSeasonTotal && (
        <div className="season-total-section">
          <div className="section-title">Season total</div>
          {seasonTotals.map((row, i) => {
            const c = BDM_COLORS[row.bdm] || {};
            const pct = seasonLeader > 0 ? Math.round((row.total / seasonLeader) * 100) : 0;
            return (
              <div className="leaderboard-row" key={row.bdm}>
                <div className="lb-top-row">
                  <RankCircle rank={i + 1} />
                  <span className="lb-bdm-name" style={{ color: c.main }}>{row.bdm}</span>
                  <div style={{ flex: 1 }} />
                  <span className="lb-pts" style={{ color: c.main }}>{row.total}</span>
                </div>
                <div className="lb-progress">
                  <div className="lb-progress-bar" style={{ width: `${pct}%`, background: c.main }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
