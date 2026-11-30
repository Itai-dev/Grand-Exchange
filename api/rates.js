// Representative exchange rates from the Bank of Israel public API, normalised for the site.
// Cached at the edge for 5 minutes, so the Bank of Israel is called at most about every 5 minutes.
const SOURCE = 'https://boi.org.il/PublicApi/GetExchangeRates';

module.exports = async (req, res) => {
  try {
    const r = await fetch(SOURCE, { headers: { accept: 'application/json' } });
    if (!r.ok) throw new Error('Bank of Israel responded ' + r.status);
    const data = await r.json();
    const list = Array.isArray(data) ? data : data.exchangeRates || data.ExchangeRates || [];
    const rates = list
      .map((x) => ({
        code: String(x.key || x.Key || x.currency || '').toUpperCase(),
        rate: Number(x.currentExchangeRate ?? x.CurrentExchangeRate ?? x.rate),
        change: Number(x.currentChange ?? x.CurrentChange ?? 0),
        unit: Number(x.unit ?? x.Unit ?? 1) || 1,
        updated: x.lastUpdate || x.LastUpdate || null,
      }))
      .filter((x) => x.code && Number.isFinite(x.rate));
    if (!rates.length) throw new Error('No rates in the Bank of Israel response');
    const updated = rates.map((x) => x.updated).filter(Boolean).sort().pop() || null;
    res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=300');
    res.status(200).json({ source: 'Bank of Israel', updated, fetchedAt: new Date().toISOString(), rates });
  } catch (err) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'rates_unavailable', message: String(err && err.message || err) });
  }
};
