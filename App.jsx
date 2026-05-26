import { useState, useEffect, useRef } from 'react';
import { IconStack2, IconTable, IconTrophy, IconLayoutGrid } from '@tabler/icons-react';
import { supabase } from './supabase';
import { getSeason, getOrCreateWeek, getAllWeeks, getWeek } from './db';
import { WEEK1_ORDER } from './constants';
import DraftRoom from './components/DraftRoom';
import DataEntry from './components/DataEntry';
import Leaderboard from './components/Leaderboard';
import TeamSheet from './components/TeamSheet';

const TABS = [
  { id: 'draft',       label: 'Draft Room',  Icon: IconStack2 },
  { id: 'data',        label: 'Data Entry',  Icon: IconTable },
  { id: 'leaderboard', label: 'Leaderboard', Icon: IconTrophy },
  { id: 'teams',       label: 'Team Sheet',  Icon: IconLayoutGrid },
];

export default function App() {
  const [tab, setTab] = useState('draft');
  const [season, setSeason] = useState(null);
  const [week, setWeek] = useState(null);
  const [allWeeks, setAllWeeks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const reloadPicksRef  = useRef(null);
  const reloadScoresRef = useRef(null);
  const reloadLbRef     = useRef(null);
  const reloadTeamRef   = useRef(null);

  async function initApp() {
    try {
      const s = await getSeason();
      setSeason(s);

      const weeks = await getAllWeeks(s.id);
      const currentWeekNum = s.current_week || 1;
      let currentWeek = weeks.find(w => w.week_number === currentWeekNum);
      if (!currentWeek) {
        currentWeek = await getOrCreateWeek(s.id, currentWeekNum, WEEK1_ORDER);
      }

      setWeek(currentWeek);
      setAllWeeks(weeks.length ? weeks : [currentWeek]);
      setLoading(false);
    } catch (e) {
      console.error(e);
      setError(e.message);
      setLoading(false);
    }
  }

  async function refreshAllWeeks() {
    if (!season) return;
    try {
      const s = await getSeason();
      setSeason(s);
      const weeks = await getAllWeeks(s.id);
      setAllWeeks(weeks);
      const currentWeek = weeks.find(w => w.week_number === s.current_week);
      if (currentWeek) setWeek(currentWeek);
    } catch (e) {
      console.error('refreshAllWeeks error:', e);
    }
  }

  async function refreshCurrentWeek() {
    if (!season || !week) return;
    try {
      const updated = await getWeek(season.id, week.week_number);
      if (updated) setWeek(updated);
    } catch (e) {
      console.error('refreshCurrentWeek error:', e);
    }
  }

  useEffect(() => { initApp(); }, []);

  useEffect(() => {
    if (!week || !season) return;

    const picksChannel = supabase
      .channel('picks-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'picks' }, () => {
        reloadPicksRef.current?.();
        reloadLbRef.current?.();
        reloadTeamRef.current?.();
        refreshCurrentWeek();
      })
      .subscribe();

    const scoresChannel = supabase
      .channel('scores-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'scores' }, () => {
        reloadScoresRef.current?.();
        reloadLbRef.current?.();
        reloadTeamRef.current?.();
      })
      .subscribe();

    const weeksChannel = supabase
      .channel('weeks-rt')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'weeks' }, () => {
        refreshAllWeeks();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(picksChannel);
      supabase.removeChannel(scoresChannel);
      supabase.removeChannel(weeksChannel);
    };
  }, [week?.id, season?.id]);

  function handleDraftComplete() {
    refreshCurrentWeek();
  }

  async function handleWeekAdvanced() {
    await refreshAllWeeks();
    setTab('draft');
  }

  if (loading) {
    return (
      <div>
        <div className="app-header">
          <div className="logo">F</div>
          <h1>Fantasy SDR</h1>
        </div>
        <div className="loading">Connecting to Supabase…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <div className="app-header">
          <div className="logo">F</div>
          <h1>Fantasy SDR</h1>
        </div>
        <div className="card" style={{ color: 'var(--color-text-danger)', background: 'var(--color-background-danger)', border: '0.5px solid #fecaca' }}>
          <strong>Connection error:</strong> {error}
          <br /><br />
          <small style={{ color: 'var(--color-text-secondary)' }}>
            1. Create a <code>.env.local</code> file with <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>.<br />
            2. Run the SQL from <code>supabase-setup.sql</code> in your Supabase project's SQL editor.<br />
            3. Restart the dev server.
          </small>
        </div>
      </div>
    );
  }

  const isDraftComplete = week?.draft_complete;

  return (
    <div>
      <div className="app-header">
        <div className="logo">F</div>
        <h1>Fantasy SDR</h1>
        <div className="header-right">
          <span className="week-badge">Week {week?.week_number || 1} / 4</span>
          <span style={{ fontSize: 12, color: 'var(--color-text-secondary)' }}>
            Prize: Takealot voucher
          </span>
        </div>
      </div>

      <div className="tabs">
        {TABS.map(t => (
          <button
            key={t.id}
            className={`tab-btn ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
            disabled={(t.id === 'data' || t.id === 'teams') && !isDraftComplete}
          >
            <t.Icon size={15} />
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'draft' && (
        <DraftRoom
          week={week}
          onDraftComplete={handleDraftComplete}
          onPicksChange={fn => { reloadPicksRef.current = fn; }}
        />
      )}
      {tab === 'data' && (
        <DataEntry
          week={week}
          season={season}
          allWeeks={allWeeks}
          onWeekAdvanced={handleWeekAdvanced}
          onScoresChange={fn => { reloadScoresRef.current = fn; }}
        />
      )}
      {tab === 'leaderboard' && (
        <Leaderboard
          week={week}
          allWeeks={allWeeks}
          onStandingsChange={fn => { reloadLbRef.current = fn; }}
        />
      )}
      {tab === 'teams' && (
        <TeamSheet
          week={week}
          onScoresChange={fn => { reloadTeamRef.current = fn; }}
        />
      )}
    </div>
  );
}
