const monthFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit',
});

export function addApprovedRevenue(
  rows: { amount: number | string; created_at: string; reviewed_at: string | null }[],
  totals: { total: number; byMonth: Record<string, number> },
) {
  for (const row of rows) {
    const parts = monthFormatter.formatToParts(new Date(row.reviewed_at ?? row.created_at));
    const year = parts.find(part => part.type === 'year')?.value;
    const month = parts.find(part => part.type === 'month')?.value;
    const key = `${year}-${month}`;
    const amount = Number(row.amount);
    totals.total += amount;
    totals.byMonth[key] = (totals.byMonth[key] ?? 0) + amount;
  }
}
