import { useState, useEffect } from 'react';
import Papa from 'papaparse';
import { REPS } from '../constants';
import { getCsvMapping, saveCsvMapping, upsertScore } from '../db';

// Fuzzy name matching: score how well rawName matches repName
function matchScore(raw, repName) {
  const r = raw.toLowerCase().trim();
  const n = repName.toLowerCase().trim();
  if (r === n) return 100;
  if (n.includes(r) || r.includes(n)) return 80;
  // First name match
  const repFirst = n.split(' ')[0];
  const rawFirst = r.split(' ')[0];
  if (repFirst === rawFirst) return 60;
  // Partial overlap
  const rParts = r.split(' ');
  const nParts = n.split(' ');
  const overlap = rParts.filter(p => p.length > 2 && nParts.some(np => np.includes(p) || p.includes(np)));
  if (overlap.length > 0) return 40;
  return 0;
}

function bestMatch(raw, reps) {
  let best = null;
  let bestS = 0;
  for (const rep of reps) {
    const s = matchScore(raw, rep.name);
    if (s > bestS) { best = rep; bestS = s; }
  }
  return bestS >= 40 ? best : null;
}

const SF_FIELDS = [
  { key: 'rep_name',   label: 'Rep name column' },
  { key: 'meetings',   label: 'Meetings booked' },
  { key: 'opp_a',      label: 'Opportunity Cat A' },
  { key: 'opp_b_high', label: 'Opportunity Cat B High' },
  { key: 'opp_b_low',  label: 'Opportunity Cat B Low' },
  { key: 'msas',       label: 'MSAs signed' },
];

const OR_FIELDS = [
  { key: 'rep_name', label: 'Rep name column' },
  { key: 'calls',    label: 'Calls / dials column' },
];

export default function CsvUploadModal({ source, weekId, weekPicks, onClose, onUpdated }) {
  const [step, setStep] = useState('mapping'); // 'mapping' | 'results'
  const [rows, setRows] = useState([]);
  const [columns, setColumns] = useState([]);
  const [mapping, setMapping] = useState({});
  const [saveMapping, setSaveMapping] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [matched, setMatched] = useState([]);
  const [unmatched, setUnmatched] = useState([]);
  const [overrides, setOverrides] = useState({});

  const fields = source === 'salesforce' ? SF_FIELDS : OR_FIELDS;
  const title = source === 'salesforce' ? 'Upload Salesforce CSV' : 'Upload Outreach CSV';

  // Load saved mapping
  useEffect(() => {
    getCsvMapping(source).then(saved => {
      if (saved?.field_mappings) setMapping(saved.field_mappings);
    });
  }, [source]);

  function handleFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (result) => {
        setRows(result.data);
        setColumns(result.meta.fields || []);
        // Auto-fill mapping if column names match saved ones
        setMapping(prev => ({ ...prev }));
      },
    });
  }

  function setMap(key, val) {
    setMapping(prev => ({ ...prev, [key]: val }));
  }

  const previewRows = rows.slice(0, 5);

  // The reps actually picked this week
  const pickedReps = weekPicks.map(p => REPS.find(r => r.name === p.rep_name)).filter(Boolean);

  async function handleConfirm() {
    if (!rows.length) return;
    setProcessing(true);

    if (saveMapping) {
      await saveCsvMapping(source, mapping);
    }

    const repNameCol = mapping['rep_name'];
    const newMatched = [];
    const newUnmatched = [];

    for (const row of rows) {
      const rawName = repNameCol ? String(row[repNameCol] || '').trim() : '';
      if (!rawName) continue;

      const match = bestMatch(rawName, pickedReps);
      if (match) {
        const scoreFields = buildScoreFields(row, mapping, source);
        newMatched.push({ rawName, rep: match, fields: scoreFields });
      } else {
        newUnmatched.push({ rawName, row });
      }
    }

    setMatched(newMatched);
    setUnmatched(newUnmatched);
    setStep('results');
    setProcessing(false);
  }

  function buildScoreFields(row, mapping, source) {
    const fields = {};
    if (source === 'outreach') {
      fields.calls = parseInt(row[mapping['calls']] || 0, 10) || 0;
    } else {
      fields.meetings   = parseInt(row[mapping['meetings']]   || 0, 10) || 0;
      fields.opp_a      = parseInt(row[mapping['opp_a']]      || 0, 10) || 0;
      fields.opp_b_high = parseInt(row[mapping['opp_b_high']] || 0, 10) || 0;
      fields.opp_b_low  = parseInt(row[mapping['opp_b_low']]  || 0, 10) || 0;
      fields.msas       = parseInt(row[mapping['msas']]       || 0, 10) || 0;
    }
    return fields;
  }

  async function handleApply() {
    setProcessing(true);
    // Apply matched
    for (const m of matched) {
      await upsertScore(weekId, m.rep.name, m.fields);
    }
    // Apply overrides for unmatched
    for (const u of unmatched) {
      const repName = overrides[u.rawName];
      if (repName && repName !== '__skip__') {
        const scoreFields = buildScoreFields(u.row, mapping, source);
        await upsertScore(weekId, repName, scoreFields);
      }
    }
    setProcessing(false);
    onUpdated && onUpdated();
    onClose();
  }

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal">
        <h2>{title}</h2>

        {step === 'mapping' && (
          <>
            <div className="modal-section-title">1. Select file</div>
            <input type="file" accept=".csv" onChange={handleFile} style={{ fontSize: 13 }} />

            {columns.length > 0 && (
              <>
                <div className="modal-section-title">2. Preview (first 5 rows)</div>
                <div className="preview-table-wrap">
                  <table className="preview-table">
                    <thead>
                      <tr>{columns.slice(0, 8).map(c => <th key={c}>{c}</th>)}</tr>
                    </thead>
                    <tbody>
                      {previewRows.map((row, i) => (
                        <tr key={i}>
                          {columns.slice(0, 8).map(c => <td key={c}>{String(row[c] ?? '')}</td>)}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="modal-section-title">3. Map columns</div>
                {fields.map(f => (
                  <div className="mapping-row" key={f.key}>
                    <label>{f.label}</label>
                    <select value={mapping[f.key] || ''} onChange={e => setMap(f.key, e.target.value)}>
                      <option value="">— select column —</option>
                      {columns.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                ))}

                <div className="save-mapping-row">
                  <input
                    type="checkbox"
                    id="saveMap"
                    checked={saveMapping}
                    onChange={e => setSaveMapping(e.target.checked)}
                  />
                  <label htmlFor="saveMap">Save mapping for next time</label>
                </div>
              </>
            )}

            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleConfirm}
                disabled={!rows.length || !mapping['rep_name'] || processing}
              >
                {processing ? 'Processing…' : 'Match reps'}
              </button>
            </div>
          </>
        )}

        {step === 'results' && (
          <>
            <div
              className="match-summary"
              style={{ background: 'var(--color-background-success)', color: 'var(--color-text-success)' }}
            >
              {matched.length} reps matched and ready to update.
              {unmatched.length > 0 && (
                <span style={{ color: 'var(--color-text-warning)', marginLeft: 8 }}>
                  {unmatched.length} rows unmatched.
                </span>
              )}
            </div>

            {matched.length > 0 && (
              <>
                <div className="modal-section-title">Matched</div>
                {matched.map(m => (
                  <div key={m.rawName} style={{ fontSize: 12, marginBottom: 3, color: 'var(--color-text-secondary)' }}>
                    "{m.rawName}" → <strong style={{ color: 'var(--color-text-primary)' }}>{m.rep.name}</strong>
                  </div>
                ))}
              </>
            )}

            {unmatched.length > 0 && (
              <>
                <div className="modal-section-title">Unmatched — assign manually or skip</div>
                <div className="unmatched-list">
                  {unmatched.map(u => (
                    <div key={u.rawName} className="unmatched-row">
                      <span className="raw-name">"{u.rawName}"</span>
                      <select
                        value={overrides[u.rawName] || '__skip__'}
                        onChange={e => setOverrides(prev => ({ ...prev, [u.rawName]: e.target.value }))}
                      >
                        <option value="__skip__">Skip</option>
                        {pickedReps.map(r => (
                          <option key={r.name} value={r.name}>{r.name}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </>
            )}

            <div className="modal-actions">
              <button className="btn btn-ghost" onClick={() => setStep('mapping')}>Back</button>
              <button className="btn btn-ghost" onClick={onClose}>Cancel</button>
              <button
                className="btn btn-primary"
                onClick={handleApply}
                disabled={processing || matched.length === 0}
              >
                {processing ? 'Updating…' : `Apply ${matched.length + Object.values(overrides).filter(v => v !== '__skip__').length} updates`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
