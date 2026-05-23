export type AssetType = 'stock' | 'crypto' | 'etf' | 'other';

export interface RegisteredSymbol {
  key: string;
  displaySymbol: string;
  finnhubSymbol: string;
  name: string;
  assetType: AssetType;
}

export interface SearchResultItem {
  key: string;
  displaySymbol: string;
  finnhubSymbol: string;
  name: string;
  assetType: AssetType;
  typeLabel: string;
  exchange?: 'US' | 'TSX' | 'CRYPTO' | 'OTHER';
}

const registry = new Map<string, RegisteredSymbol>();

export function registerSymbol(item: Omit<RegisteredSymbol, 'key'> & { key?: string }): RegisteredSymbol {
  const key = item.key ?? item.displaySymbol;
  const entry: RegisteredSymbol = { ...item, key };
  registry.set(key, entry);
  return entry;
}

export function getRegisteredSymbol(key: string): RegisteredSymbol | undefined {
  return registry.get(key);
}

export function getFinnhubSymbol(key: string): string {
  return registry.get(key)?.finnhubSymbol ?? legacyFinnhubSymbol(key);
}

export function getDisplaySymbol(key: string): string {
  return registry.get(key)?.displaySymbol ?? key;
}

export function getSymbolName(key: string): string {
  return registry.get(key)?.name ?? key;
}

export function getAssetType(key: string): AssetType {
  return registry.get(key)?.assetType ?? 'stock';
}

export function getAllRegisteredKeys(): string[] {
  return [...registry.keys()];
}

function legacyFinnhubSymbol(key: string): string {
  if (key === 'BTC-USD') return 'BINANCE:BTCUSDT';
  if (key === 'ETH-USD') return 'BINANCE:ETHUSDT';
  if (key.includes(':') || key.includes('.')) return key;
  return key;
}

export function isTsxSymbol(symbol: string): boolean {
  return symbol.endsWith('.TO') || symbol.startsWith('TSX:');
}

export function toTsxQuoteSymbol(symbol: string): string {
  if (symbol.startsWith('TSX:')) return `${symbol.slice(4)}.TO`;
  if (symbol.endsWith('.TO')) return symbol;
  return `${symbol}.TO`;
}

export function isCryptoKey(key: string): boolean {
  const reg = registry.get(key);
  if (reg) return reg.assetType === 'crypto';
  if (isTsxSymbol(key)) return false;
  return key.includes('-USD') || (key.includes(':') && !key.startsWith('TSX:'));
}

export function classifyFinnhubType(type: string): AssetType {
  const t = type.toLowerCase();
  if (t.includes('crypto')) return 'crypto';
  if (t.includes('etf') || t.includes('fund')) return 'etf';
  if (
    t.includes('stock') ||
    t.includes('adr') ||
    t.includes('equity') ||
    t.includes('reit') ||
    t.includes('canadian') ||
    t.includes('trust')
  ) return 'stock';
  return 'other';
}

export function searchResultToRegistered(item: SearchResultItem): RegisteredSymbol {
  return registerSymbol({
    key: item.key,
    displaySymbol: item.displaySymbol,
    finnhubSymbol: item.finnhubSymbol,
    name: item.name,
    assetType: item.assetType,
  });
}

/** Bootstrap default app symbols into the registry */
export function initDefaultRegistry(symbols: Array<{ ticker: string; name: string; sector: string }>): void {
  for (const s of symbols) {
    if (registry.has(s.ticker)) continue;
    const assetType: AssetType =
      s.sector === 'Crypto' ? 'crypto' : s.sector === 'ETF' ? 'etf' : 'stock';
    registerSymbol({
      key: s.ticker,
      displaySymbol: s.ticker,
      finnhubSymbol: legacyFinnhubSymbol(s.ticker),
      name: s.name,
      assetType,
    });
  }
}

export function makeRegistryKey(finnhubSymbol: string, displaySymbol: string): string {
  if (finnhubSymbol.includes(':') || finnhubSymbol.includes('.')) return finnhubSymbol;
  return displaySymbol || finnhubSymbol;
}
