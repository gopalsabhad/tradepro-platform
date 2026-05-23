import type { SearchResultItem, AssetType } from './symbolRegistry';
import {
  classifyFinnhubType,
  isTsxSymbol,
  makeRegistryKey,
  toTsxQuoteSymbol,
} from './symbolRegistry';

const searchCache = new Map<string, { results: SearchResultItem[]; expires: number }>();
const CACHE_TTL = 60_000;

interface FinnhubSearchHit {
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
}

interface FinnhubExchangeSymbol {
  currency: string;
  description: string;
  displaySymbol: string;
  symbol: string;
  type: string;
}

export type SearchFilter = AssetType | 'all' | 'tsx';

let tsxSymbolCache: SearchResultItem[] | null = null;
let tsxLoadPromise: Promise<SearchResultItem[]> | null = null;

export function hasSymbolSearchApi(): boolean {
  return Boolean(import.meta.env.VITE_FINNHUB_API_KEY);
}

function mapGlobalHit(h: FinnhubSearchHit): SearchResultItem | null {
  if (!h.symbol || !h.displaySymbol) return null;

  const tsx = isTsxSymbol(h.symbol) || h.type.toLowerCase().includes('canadian');
  const finnhubSymbol = tsx ? toTsxQuoteSymbol(h.symbol) : h.symbol;
  const assetType = classifyFinnhubType(h.type);

  return {
    key: makeRegistryKey(finnhubSymbol, h.displaySymbol),
    displaySymbol: h.displaySymbol.replace('.TO', ''),
    finnhubSymbol,
    name: h.description,
    assetType,
    typeLabel: tsx ? `${h.type} · TSX` : h.type,
    exchange: tsx ? 'TSX' : assetType === 'crypto' ? 'CRYPTO' : 'US',
  };
}

function mapTsxExchangeSymbol(s: FinnhubExchangeSymbol): SearchResultItem | null {
  const assetType = classifyFinnhubType(s.type);
  if (assetType === 'other') return null;

  const finnhubSymbol = toTsxQuoteSymbol(s.symbol);
  const displaySymbol = (s.displaySymbol || s.symbol).replace('.TO', '');

  return {
    key: finnhubSymbol,
    displaySymbol,
    finnhubSymbol,
    name: s.description,
    assetType,
    typeLabel: `${s.type} · TSX`,
    exchange: 'TSX',
  };
}

async function loadTsxSymbols(): Promise<SearchResultItem[]> {
  if (tsxSymbolCache) return tsxSymbolCache;
  if (tsxLoadPromise) return tsxLoadPromise;

  const token = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!token) return [];

  tsxLoadPromise = (async () => {
    try {
      const url = `/api/finnhub/api/v1/stock/symbol?exchange=TO&token=${token}`;
      const res = await fetch(url);
      if (!res.ok) return [];

      const data: FinnhubExchangeSymbol[] = await res.json();
      tsxSymbolCache = data
        .map(mapTsxExchangeSymbol)
        .filter((r): r is SearchResultItem => r !== null);
      return tsxSymbolCache;
    } catch (err) {
      console.warn('[SymbolSearch] TSX load error:', err);
      return [];
    } finally {
      tsxLoadPromise = null;
    }
  })();

  return tsxLoadPromise;
}

function searchTsxLocal(query: string, limit = 20): SearchResultItem[] {
  if (!tsxSymbolCache) return [];
  const q = query.toLowerCase();

  return tsxSymbolCache
    .filter(
      (s) =>
        s.displaySymbol.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.finnhubSymbol.toLowerCase().includes(q)
    )
    .slice(0, limit);
}

function dedupeResults(items: SearchResultItem[]): SearchResultItem[] {
  const seen = new Set<string>();
  return items.filter((item) => {
    if (seen.has(item.key)) return false;
    seen.add(item.key);
    return true;
  });
}

function filterByType(results: SearchResultItem[], filter: SearchFilter): SearchResultItem[] {
  if (filter === 'all') return results;
  if (filter === 'tsx') return results.filter((r) => r.exchange === 'TSX');
  return results.filter((r) => r.assetType === filter);
}

export async function searchSymbols(
  query: string,
  assetFilter: SearchFilter = 'all'
): Promise<SearchResultItem[]> {
  const q = query.trim();
  if (q.length === 0) return [];

  const cacheKey = `${q.toLowerCase()}:${assetFilter}`;
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expires > Date.now()) return cached.results;

  const token = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!token) return [];

  try {
    await loadTsxSymbols();

    const url = `/api/finnhub/api/v1/search?q=${encodeURIComponent(q)}&token=${token}`;
    const res = await fetch(url);
    if (!res.ok) return [];

    const json = await res.json();
    const hits: FinnhubSearchHit[] = json.result ?? [];

    const globalResults = hits
      .map(mapGlobalHit)
      .filter((r): r is SearchResultItem => r !== null)
      .filter((r) => r.assetType !== 'other' || q.length >= 2);

    const tsxLocal = searchTsxLocal(q, 25);

    const merged = dedupeResults([
      ...tsxLocal,
      ...globalResults.filter((r) => r.exchange === 'TSX'),
      ...globalResults,
    ]).slice(0, 40);

    const filtered = filterByType(merged, assetFilter);
    searchCache.set(cacheKey, { results: filtered, expires: Date.now() + CACHE_TTL });
    return filtered;
  } catch (err) {
    console.warn('[SymbolSearch] API error:', err);
    return [];
  }
}

export async function prefetchTsxSymbols(): Promise<void> {
  if (hasSymbolSearchApi()) await loadTsxSymbols();
}

export async function fetchSearchResultQuote(
  item: SearchResultItem
): Promise<{ price: number; changePercent: number } | null> {
  const token = import.meta.env.VITE_FINNHUB_API_KEY;
  if (!token) return null;

  try {
    const url = `/api/finnhub/api/v1/quote?symbol=${encodeURIComponent(item.finnhubSymbol)}&token=${token}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const json = await res.json();
    if (!json.c || json.c === 0) return null;
    return { price: json.c, changePercent: json.dp ?? 0 };
  } catch {
    return null;
  }
}
