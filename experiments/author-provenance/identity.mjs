// Offline fixture contract: candidate identity is not verified identity.
const ORCID = /^(\d{4})-(\d{4})-(\d{4})-(\d{3}[\dX])$/;
const DOI = /^10\.\d{4,9}\/[a-z0-9._;()/:-]+$/;
const goodOrcid = id => {
  if (typeof id !== 'string' || !ORCID.test(id)) return false;
  const digits = id.replaceAll('-', '');
  const rest = (12 - [...digits.slice(0, 15)].reduce((a, d) => (a + Number(d)) * 2, 0) % 11) % 11;
  return digits[15] === (rest === 10 ? 'X' : String(rest));
};
const goodDay = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
  && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
const workKey = row => row.doi;
const claimKey = row => row.doi + '#' + row.authorPosition;

export function audit(rows) {
  const bySlot = new Map();
  for (const row of rows) {
    if (!row || typeof row.doi !== 'string' || !DOI.test(row.doi)
      || !Number.isSafeInteger(row.authorPosition) || row.authorPosition < 1
      || !goodDay(row.publicationDay) || !goodDay(row.checkedDay) || row.checkedDay < row.publicationDay
      || typeof row.source !== 'string' || !row.source.startsWith('fixture:')
      || typeof row.name !== 'string' || !row.name.trim()
      || !(row.orcid === null || goodOrcid(row.orcid))
      || !(row.affiliation === null || typeof row.affiliation === 'string' && row.affiliation.trim())
      || !(row.explicitVersionOf === null || typeof row.explicitVersionOf === 'string'
        && DOI.test(row.explicitVersionOf) && row.explicitVersionOf !== row.doi)) {
      throw Error('Invalid synthetic source assertion');
    }
    const key = claimKey(row);
    const claims = bySlot.get(key) ?? [];
    claims.push(row);
    bySlot.set(key, claims);
  }
  const slots = [...bySlot.entries()].map(([key, rows]) => {
    const ids = [...new Set(rows.map(row => row.orcid).filter(Boolean))];
    const names = new Set(rows.map(row => row.name));
    const conflict = ids.length > 1 || names.size > 1;
    const assertions = rows.map(({source, publicationDay, checkedDay, affiliation, explicitVersionOf}) => ({
      source, publicationDay, checkedDay, affiliation, explicitVersionOf
    }));
    return {key, doi: workKey(rows[0]), identity: conflict ? 'conflict' : ids.length === 1 ? 'candidate' : 'unknown',
      candidateOrcid: !conflict && ids.length === 1 ? ids[0] : null,
      assertions, currentAffiliation: null, verifiedPerson: false};
  });
  const ids = new Map();
  for (const slot of slots) {
    if (!slot.candidateOrcid) continue;
    const claims = ids.get(slot.candidateOrcid) ?? [];
    claims.push(slot.key);
    ids.set(slot.candidateOrcid, claims);
  }
  return {slots, candidateLinks: [...ids.values()].filter(keys => keys.length > 1),
    nominationEligible: false};
}
