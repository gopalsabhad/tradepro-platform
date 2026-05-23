import type {
  AccountSummary,
  Order,
  OrderFormParams,
  OrderStatus,
  Position,
  Trade,
} from '../types/trading';
import { COMMISSION_RATE, generateId } from './constants';
import { marketSimulator } from './marketSimulator';

export interface TradingState {
  balance: number;
  orders: Order[];
  positions: Position[];
  trades: Trade[];
  realizedPnL: number;
  dayStartEquity: number;
}

export function createInitialTradingState(initialBalance: number): TradingState {
  return {
    balance: initialBalance,
    orders: [],
    positions: [],
    trades: [],
    realizedPnL: 0,
    dayStartEquity: initialBalance,
  };
}

function canFillOrder(order: Order, currentPrice: number): boolean {
  switch (order.type) {
    case 'market':
      return true;
    case 'limit':
      if (order.side === 'buy') return currentPrice <= (order.limitPrice ?? Infinity);
      return currentPrice >= (order.limitPrice ?? 0);
    case 'stop':
      if (order.side === 'buy') return currentPrice >= (order.stopPrice ?? Infinity);
      return currentPrice <= (order.stopPrice ?? 0);
    case 'stop_limit':
      if (order.side === 'buy') {
        return currentPrice >= (order.stopPrice ?? Infinity) && currentPrice <= (order.limitPrice ?? Infinity);
      }
      return currentPrice <= (order.stopPrice ?? 0) && currentPrice >= (order.limitPrice ?? 0);
    default:
      return false;
  }
}

function getFillPrice(order: Order, currentPrice: number): number {
  if (order.type === 'market') return currentPrice;
  if (order.type === 'limit' || order.type === 'stop_limit') return order.limitPrice ?? currentPrice;
  return currentPrice;
}

export function placeOrder(state: TradingState, params: OrderFormParams): { state: TradingState; order: Order; error?: string } {
  const { symbol, side, type, quantity, limitPrice, stopPrice, timeInForce } = params;

  if (quantity <= 0) return { state, order: {} as Order, error: 'Quantity must be positive' };
  if (type === 'limit' && !limitPrice) return { state, order: {} as Order, error: 'Limit price required' };
  if ((type === 'stop' || type === 'stop_limit') && !stopPrice) return { state, order: {} as Order, error: 'Stop price required' };
  if (type === 'stop_limit' && !limitPrice) return { state, order: {} as Order, error: 'Limit price required for stop-limit' };

  const currentPrice = marketSimulator.getPrice(symbol);
  const estimatedCost = quantity * (limitPrice ?? currentPrice);
  const fee = estimatedCost * COMMISSION_RATE;

  if (side === 'buy' && estimatedCost + fee > state.balance) {
    return { state, order: {} as Order, error: 'Insufficient buying power' };
  }

  const order: Order = {
    id: generateId(),
    symbol,
    side,
    type,
    quantity,
    filledQuantity: 0,
    limitPrice,
    stopPrice,
    timeInForce,
    status: type === 'market' ? 'pending' : 'open',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  let newState = { ...state, orders: [...state.orders, order] };

  if (type === 'market' || canFillOrder(order, currentPrice)) {
    const result = executeOrder(newState, order.id, currentPrice);
    newState = result.state;
    const filledOrder = result.order;
    return { state: newState, order: filledOrder ?? order };
  }

  return { state: newState, order };
}

function executeOrder(state: TradingState, orderId: string, fillPrice: number): { state: TradingState; order?: Order } {
  const orderIndex = state.orders.findIndex((o) => o.id === orderId);
  if (orderIndex === -1) return { state };

  const order = { ...state.orders[orderIndex] };
  const remaining = order.quantity - order.filledQuantity;
  if (remaining <= 0) return { state };

  const price = getFillPrice(order, fillPrice);
  const fillQty = remaining;
  const notional = fillQty * price;
  const fee = notional * COMMISSION_RATE;

  const trade: Trade = {
    id: generateId(),
    orderId: order.id,
    symbol: order.symbol,
    side: order.side,
    quantity: fillQty,
    price,
    fee,
    timestamp: Date.now(),
  };

  order.filledQuantity = order.quantity;
  order.avgFillPrice = price;
  order.status = 'filled';
  order.updatedAt = Date.now();

  let newBalance = state.balance;
  let newPositions = [...state.positions];
  let newRealizedPnL = state.realizedPnL;

  if (order.side === 'buy') {
    newBalance -= notional + fee;
    newPositions = updatePosition(newPositions, order.symbol, fillQty, price, 'long');
  } else {
    const posResult = closeOrShortPosition(newPositions, order.symbol, fillQty, price);
    newPositions = posResult.positions;
    newBalance += notional - fee;
    newRealizedPnL += posResult.realizedPnL;
  }

  const newOrders = [...state.orders];
  newOrders[orderIndex] = order;

  return {
    state: {
      ...state,
      balance: newBalance,
      orders: newOrders,
      positions: newPositions,
      trades: [...state.trades, trade],
      realizedPnL: newRealizedPnL,
    },
    order,
  };
}

function updatePosition(positions: Position[], symbol: string, qty: number, price: number, side: 'long' | 'short'): Position[] {
  const existing = positions.find((p) => p.symbol === symbol);
  const currentPrice = marketSimulator.getPrice(symbol);

  if (existing && existing.side === side) {
    const totalQty = existing.quantity + qty;
    const avgPrice = (existing.avgEntryPrice * existing.quantity + price * qty) / totalQty;
    const unrealizedPnL = side === 'long'
      ? (currentPrice - avgPrice) * totalQty
      : (avgPrice - currentPrice) * totalQty;
    return positions.map((p) =>
      p.symbol === symbol
        ? {
            ...p,
            quantity: totalQty,
            avgEntryPrice: avgPrice,
            currentPrice,
            unrealizedPnL,
            unrealizedPnLPercent: (unrealizedPnL / (avgPrice * totalQty)) * 100,
            marginUsed: avgPrice * totalQty,
          }
        : p
    );
  }

  const unrealizedPnL = 0;
  return [
    ...positions,
    {
      id: generateId(),
      symbol,
      side,
      quantity: qty,
      avgEntryPrice: price,
      currentPrice,
      unrealizedPnL,
      unrealizedPnLPercent: 0,
      marginUsed: price * qty,
      openedAt: Date.now(),
    },
  ];
}

function closeOrShortPosition(
  positions: Position[],
  symbol: string,
  qty: number,
  price: number
): { positions: Position[]; realizedPnL: number } {
  const existing = positions.find((p) => p.symbol === symbol && p.side === 'long');
  if (!existing) {
    return {
      positions: updatePosition(positions, symbol, qty, price, 'short'),
      realizedPnL: 0,
    };
  }

  const closeQty = Math.min(qty, existing.quantity);
  const realizedPnL = (price - existing.avgEntryPrice) * closeQty;
  const remaining = existing.quantity - closeQty;

  if (remaining <= 0) {
    return {
      positions: positions.filter((p) => !(p.symbol === symbol && p.side === 'long')),
      realizedPnL,
    };
  }

  const currentPrice = marketSimulator.getPrice(symbol);
  const unrealizedPnL = (currentPrice - existing.avgEntryPrice) * remaining;
  return {
    positions: positions.map((p) =>
      p.symbol === symbol && p.side === 'long'
        ? {
            ...p,
            quantity: remaining,
            unrealizedPnL,
            unrealizedPnLPercent: (unrealizedPnL / (p.avgEntryPrice * remaining)) * 100,
            marginUsed: p.avgEntryPrice * remaining,
          }
        : p
    ),
    realizedPnL,
  };
}

export function cancelOrder(state: TradingState, orderId: string): TradingState {
  return {
    ...state,
    orders: state.orders.map((o) =>
      o.id === orderId && (o.status === 'open' || o.status === 'pending')
        ? { ...o, status: 'cancelled' as OrderStatus, updatedAt: Date.now() }
        : o
    ),
  };
}

export function closePosition(state: TradingState, positionId: string): { state: TradingState; error?: string } {
  const position = state.positions.find((p) => p.id === positionId);
  if (!position) return { state, error: 'Position not found' };

  const result = placeOrder(state, {
    symbol: position.symbol,
    side: position.side === 'long' ? 'sell' : 'buy',
    type: 'market',
    quantity: position.quantity,
    timeInForce: 'IOC',
  });

  return { state: result.state, error: result.error };
}

export function processOpenOrders(state: TradingState): TradingState {
  let current = state;
  for (const order of current.orders) {
    if (order.status !== 'open') continue;
    const price = marketSimulator.getPrice(order.symbol);
    if (canFillOrder(order, price)) {
      const result = executeOrder(current, order.id, price);
      current = result.state;
    }
  }
  return current;
}

export function refreshPositions(state: TradingState): TradingState {
  if (state.positions.length === 0) return state;

  const positions = state.positions.map((p) => {
    const currentPrice = marketSimulator.getPrice(p.symbol);
    const unrealizedPnL =
      p.side === 'long'
        ? (currentPrice - p.avgEntryPrice) * p.quantity
        : (p.avgEntryPrice - currentPrice) * p.quantity;
    return {
      ...p,
      currentPrice,
      unrealizedPnL,
      unrealizedPnLPercent: (unrealizedPnL / (p.avgEntryPrice * p.quantity)) * 100,
    };
  });
  return { ...state, positions };
}

export function computeAccountSummary(state: TradingState): AccountSummary {
  const unrealizedPnL = state.positions.reduce((s, p) => s + p.unrealizedPnL, 0);
  const marginUsed = state.positions.reduce((s, p) => s + p.marginUsed, 0);
  const equity = state.balance + marginUsed + unrealizedPnL;
  const dayPnL = equity - state.dayStartEquity;
  const dayPnLPercent = state.dayStartEquity > 0 ? (dayPnL / state.dayStartEquity) * 100 : 0;

  return {
    balance: state.balance,
    equity,
    buyingPower: state.balance,
    marginUsed,
    unrealizedPnL,
    realizedPnL: state.realizedPnL,
    dayPnL,
    dayPnLPercent,
  };
}
