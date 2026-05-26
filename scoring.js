import { REPS } from './constants';

export function calcScore(score) {
  if (!score) return 0;
  const tool = score.tool || 'outreach';
  const threshold = tool === 'nooks' ? 800 : 500;
  const callPts = (score.calls || 0) >= threshold ? 10 : 0;
  const meetPts = (score.meetings || 0) * 10;
  const oppApts = (score.opp_a || 0) * 20;
  const oppBHiPts = (score.opp_b_high || 0) * 15;
  const oppBLoPts = (score.opp_b_low || 0) * 10;
  const msaPts = (score.msas || 0) * 25;
  return callPts + meetPts + oppApts + oppBHiPts + oppBLoPts + msaPts;
}

export function teamPts(bdmName, picks, scoreMap) {
  const myPicks = picks.filter(p => p.bdm_name === bdmName);
  return myPicks.reduce((sum, p) => sum + calcScore(scoreMap[p.rep_name]), 0);
}

// Returns which categories are still pickable for a BDM given their current picks
export function canPickCategory(category, currentPicks) {
  const seniors  = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Senior').length;
  const ramped   = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Ramped').length;
  const ramping  = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Ramping').length;
  const total    = currentPicks.length;

  if (total >= 4) return false;

  if (category === 'Senior') {
    return seniors < 1;
  }
  if (category === 'Ramped') {
    // Need 2 or 3 Ramped
    // Max 3 if no Ramping slot, max 2 if taking Ramping
    return ramped < 3;
  }
  if (category === 'Ramping') {
    return ramping < 1;
  }
  return false;
}

// Check if a pick would leave the roster completable
// After picking this rep, is it still possible to finish a valid 4-pick roster?
export function isPickValid(category, currentPicks) {
  if (!canPickCategory(category, currentPicks)) return false;

  const seniors  = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Senior').length;
  const ramped   = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Ramped').length;
  const ramping  = currentPicks.filter(p => getRepCategory(p.rep_name) === 'Ramping').length;

  // Simulate after pick
  const newSeniors  = seniors  + (category === 'Senior'  ? 1 : 0);
  const newRamped   = ramped   + (category === 'Ramped'  ? 1 : 0);
  const newRamping  = ramping  + (category === 'Ramping' ? 1 : 0);
  const newTotal    = newSeniors + newRamped + newRamping;
  const remaining   = 4 - newTotal;

  // Must eventually have exactly 1 Senior
  if (newSeniors > 1) return false;
  // Must eventually have 2-3 Ramped
  if (newRamped > 3) return false;
  // Must eventually have 0-1 Ramping
  if (newRamping > 1) return false;

  // Check if still completable
  const minRampedNeeded = Math.max(0, 2 - newRamped);
  const seniorNeeded    = newSeniors === 0 ? 1 : 0;
  const minNeeded       = seniorNeeded + minRampedNeeded;

  if (minNeeded > remaining) return false;

  return true;
}

export function getRepCategory(repName) {
  const rep = REPS.find(r => r.name === repName);
  return rep ? rep.category : null;
}

export function getRosterSlots(picks) {
  // Returns array of 4 slot objects: { label, rep }
  const senior  = picks.find(p => getRepCategory(p.rep_name) === 'Senior');
  const ramped  = picks.filter(p => getRepCategory(p.rep_name) === 'Ramped');
  const ramping = picks.find(p => getRepCategory(p.rep_name) === 'Ramping');

  return [
    { label: 'S',  rep: senior?.rep_name || null },
    { label: 'R',  rep: ramped[0]?.rep_name || null },
    { label: 'R',  rep: ramped[1]?.rep_name || null },
    { label: 'Ra', rep: ramped[2]?.rep_name || ramping?.rep_name || null, isRa: !ramped[2] },
  ];
}
