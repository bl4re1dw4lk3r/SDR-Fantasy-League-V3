import { supabase } from './supabase';
import { WEEK1_ORDER } from './constants';

// ── Season ──────────────────────────────────────────────────────────────────

export async function getSeason() {
  const { data, error } = await supabase
    .from('seasons')
    .select('*')
    .order('created_at', { ascending: true })
    .limit(1)
    .single();
  if (error) throw error;
  return data;
}

// ── Weeks ────────────────────────────────────────────────────────────────────

export async function getOrCreateWeek(seasonId, weekNumber, draftOrder) {
  const { data: existing } = await supabase
    .from('weeks')
    .select('*')
    .eq('season_id', seasonId)
    .eq('week_number', weekNumber)
    .maybeSingle();

  if (existing) return existing;

  const { data, error } = await supabase
    .from('weeks')
    .insert({ season_id: seasonId, week_number: weekNumber, draft_order: draftOrder || WEEK1_ORDER })
    .select()
    .single();

  if (error) {
    // Concurrent insert (e.g. React StrictMode double-invoke) — fetch the winner
    if (error.code === '23505') {
      const { data: race } = await supabase
        .from('weeks')
        .select('*')
        .eq('season_id', seasonId)
        .eq('week_number', weekNumber)
        .single();
      return race;
    }
    throw error;
  }
  return data;
}

export async function getWeek(seasonId, weekNumber) {
  const { data, error } = await supabase
    .from('weeks')
    .select('*')
    .eq('season_id', seasonId)
    .eq('week_number', weekNumber)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function getAllWeeks(seasonId) {
  const { data, error } = await supabase
    .from('weeks')
    .select('*')
    .eq('season_id', seasonId)
    .order('week_number');
  if (error) throw error;
  return data || [];
}

export async function updateWeekPickIdx(weekId, pickIdx) {
  const { error } = await supabase
    .from('weeks')
    .update({ pick_idx: pickIdx })
    .eq('id', weekId);
  if (error) throw error;
}

export async function completeDraft(weekId) {
  const { error } = await supabase
    .from('weeks')
    .update({ draft_complete: true })
    .eq('id', weekId);
  if (error) throw error;
}

export async function resetDraft(weekId) {
  const { error: picksErr } = await supabase
    .from('picks')
    .delete()
    .eq('week_id', weekId);
  if (picksErr) throw picksErr;

  const { error } = await supabase
    .from('weeks')
    .update({ draft_complete: false, pick_idx: 0 })
    .eq('id', weekId);
  if (error) throw error;
}

export async function advanceWeek(seasonId, newWeekNumber, newDraftOrder) {
  await supabase
    .from('seasons')
    .update({ current_week: newWeekNumber })
    .eq('id', seasonId);

  return getOrCreateWeek(seasonId, newWeekNumber, newDraftOrder);
}

// ── Picks ────────────────────────────────────────────────────────────────────

export async function getPicks(weekId) {
  const { data, error } = await supabase
    .from('picks')
    .select('*')
    .eq('week_id', weekId)
    .order('pick_order');
  if (error) throw error;
  return data || [];
}

export async function addPick(weekId, bdmName, repName, pickOrder) {
  const { error } = await supabase
    .from('picks')
    .insert({ week_id: weekId, bdm_name: bdmName, rep_name: repName, pick_order: pickOrder });
  if (error) throw error;
}

// ── Scores ───────────────────────────────────────────────────────────────────

export async function getScores(weekId) {
  const { data, error } = await supabase
    .from('scores')
    .select('*')
    .eq('week_id', weekId);
  if (error) throw error;
  return data || [];
}

export async function upsertScore(weekId, repName, fields) {
  const { error } = await supabase
    .from('scores')
    .upsert(
      { week_id: weekId, rep_name: repName, ...fields, updated_at: new Date().toISOString() },
      { onConflict: 'week_id,rep_name' }
    );
  if (error) throw error;
}

// ── CSV Mappings ─────────────────────────────────────────────────────────────

export async function getCsvMapping(source) {
  const { data } = await supabase
    .from('csv_mappings')
    .select('*')
    .eq('source', source)
    .maybeSingle();
  return data;
}

export async function saveCsvMapping(source, fieldMappings) {
  const { error } = await supabase
    .from('csv_mappings')
    .upsert(
      { source, field_mappings: fieldMappings, updated_at: new Date().toISOString() },
      { onConflict: 'source' }
    );
  if (error) throw error;
}
