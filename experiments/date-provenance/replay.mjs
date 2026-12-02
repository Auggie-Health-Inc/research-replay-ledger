import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {replay} from '../../verify.mjs';

const root = new URL('../../', import.meta.url);
const validDay = date => typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date)
  && Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0, 10) === date;

export function publicationBucket({date, precision}, [start, end]) {
  if (!validDay(start) || !validDay(end) || start >= end) throw Error('Invalid bucket');
  if (date == null || precision !== 'day') return 'withheld';
  if (!validDay(date)) throw Error('Invalid source day');
  return date >= start && date < end ? 'inside' : 'outside';
}

export function summarize(read = path => readFileSync(new URL(path, root))) {
  // Verify counts, input digests and lineage first, then use the exact buffered bytes.
  const buffered = new Map();
  const result = replay(path => {
    const bytes = Buffer.from(read(path));
    buffered.set(path, bytes);
    return bytes;
  });
  return result.receipts.map(receipt => {
    const evidence = JSON.parse(buffered.get(receipt.file));
    const works = new Map();
    for (const row of evidence.references) {
      let work = works.get(row.doi);
      if (!work) {
        const publication = {date: row.published, precision: 'day', sourceTimezone: null};
        work = {
          doi: row.doi, publication, relation: publicationBucket(publication, receipt.window),
          indexObservedAt: null, citationOrdinal: null, publicReferencePointers: [],
        };
        works.set(row.doi, work);
      }
      work.publicReferencePointers.push(row.source);
    }
    return {
      receiptSha256: receipt.sha256, previousReceiptSha256: evidence.parentSha256,
      checkedAt: receipt.checkedAt, targetDoi: receipt.target, publicationDateRange: receipt.window,
      rangeEndExclusive: true, coverage: 'partial', knownUniqueWorksInRange: receipt.lowerBound,
      total: null, exactGlobalOrdinals: null, firstIndexArrival: null,
      works: [...works.values()].sort((a, b) => a.doi < b.doi ? -1 : a.doi > b.doi ? 1 : 0),
    };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    console.log(JSON.stringify(summarize(), null, 2));
  } catch {
    console.error('Input evidence failed verification; no results emitted.');
    process.exitCode = 1;
  }
}
