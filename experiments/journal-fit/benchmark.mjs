// A synthetic evaluation contract, not a recommender or a prediction model.
const day = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x)
  && Number.isFinite(Date.parse(x)) && new Date(x).toISOString().slice(0,10) === x;
const opaque = x => typeof x === 'string' && /^fixture:[a-z0-9-]{1,60}$/.test(x);
const types = new Set(['fit-input','forecast','intent','submitted','acceptance','rejection','publication']);

export function evaluate(row, {forecastAt, horizonEnd, snapshotAt}) {
  if (!opaque(row?.paper) || !opaque(row?.journal) || !Array.isArray(row?.events) ||
      ![forecastAt,horizonEnd,snapshotAt,row.preprintPublicAt].every(day) ||
      !(row.preprintPublicAt < forecastAt && forecastAt < horizonEnd && snapshotAt >= forecastAt)) {
    throw Error('Invalid predeclared sample or chronology');
  }
  for (const e of row.events) {
    if (!types.has(e?.type) || !opaque(e.source) || !opaque(e.journal) ||
        ![e.occurredAt, e.availableAt].every(day) || e.occurredAt > e.availableAt ||
        !['public','restricted'].includes(e.access)) throw Error('Invalid event evidence');
  }
  const visible = row.events.filter(e => e.access === 'public' && e.journal === row.journal &&
      e.availableAt <= snapshotAt);
  const fitInputSources = visible.filter(e => e.type === 'fit-input' && e.availableAt < forecastAt)
      .map(e => e.source).sort();
  const eventBy = (type, pred) => visible.some(e => e.type === type && pred(e));
  const asOf = e => e.availableAt < forecastAt; // With day precision, same-day order is not known.
  const afterForecast = e => e.occurredAt > forecastAt && e.occurredAt <= horizonEnd;
  const beforeOrTied = e => e.occurredAt <= forecastAt;
  const submittedByHorizon = eventBy('submitted', afterForecast);
  const accepted = eventBy('acceptance', afterForecast);
  const rejected = eventBy('rejection', afterForecast);
  const rejectionAfterSubmission = eventBy('rejection', e => afterForecast(e)
    && eventBy('submitted', s => afterForecast(s) && s.occurredAt < e.occurredAt));
  const precluded = eventBy('acceptance', beforeOrTied) || eventBy('publication', beforeOrTied);
  let outcome;
  if (precluded) outcome = 'exclude-prior-or-same-day-outcome';
  else if (accepted && rejected) outcome = 'withhold-conflicting-evidence';
  else if (accepted) outcome = 'acceptance-observed';
  else if (rejectionAfterSubmission) outcome = 'explicit-rejection-observed';
  else if (snapshotAt < horizonEnd) outcome = 'right-censored';
  else outcome = 'unknown-after-window';
  return {
    fitInputSources, forecastRecorded: eventBy('forecast', asOf),
    intentRecorded: eventBy('intent', asOf), submittedByHorizon,
    publicationObservedByHorizon: eventBy('publication', afterForecast), outcome,
    trainingEligible: false, performanceEstimate: null
  };
}
