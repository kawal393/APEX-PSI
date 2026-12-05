// Read every published article even when PostgREST caps each response at 1,000 rows.
// The stable id ordering and exact count turn a silent partial audit into a failure.

export function contentRangeTotal(value) {
  if (!value) return null;
  const match = String(value).match(/\/(\d+)$/);
  return match ? Number(match[1]) : null;
}

export async function readAllPublishedArticles(fetchPage, pageSize = 1000) {
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
    throw new Error("article page size must be an integer from 1 to 1000");
  }

  const rows = [];
  const seenIds = new Set();
  let expectedTotal = null;

  for (let offset = 0; ; offset += pageSize) {
    const page = await fetchPage({ offset, limit: pageSize });
    if (!page || !Array.isArray(page.rows)) throw new Error("article page did not return a row array");

    if (page.total !== null && page.total !== undefined) {
      if (!Number.isInteger(page.total) || page.total < 0) throw new Error("invalid exact article count");
      if (expectedTotal !== null && page.total !== expectedTotal) {
        throw new Error(`published article count changed during pagination: ${expectedTotal} -> ${page.total}`);
      }
      expectedTotal = page.total;
    }

    for (const row of page.rows) {
      if (!row || typeof row.id !== "string") throw new Error("published article is missing its id");
      if (seenIds.has(row.id)) throw new Error(`published article ${row.id} appeared on more than one page`);
      seenIds.add(row.id);
      rows.push(row);
    }

    if (expectedTotal !== null) {
      if (rows.length > expectedTotal) throw new Error("pagination returned more rows than the exact article count");
      if (rows.length === expectedTotal) break;
      if (page.rows.length === 0) {
        throw new Error(`article pagination stopped at ${rows.length} of ${expectedTotal} rows`);
      }
    } else if (page.rows.length < pageSize) {
      break;
    }

    if (rows.length > 100_000) throw new Error("refusing an unbounded article scan");
  }

  if (expectedTotal !== null && rows.length !== expectedTotal) {
    throw new Error(`article audit read ${rows.length} of ${expectedTotal} published rows`);
  }
  return rows;
}
