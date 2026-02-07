import * as chai from 'chai';
import { formatQuote, calculateChange } from '../utils/formatStock.mjs';

const expect = chai.expect;

describe('formatQuote', () => {
  it('should convert raw Finnhub keys to readable keys', () => {
    const raw = { c: 178.42, h: 181.62, l: 174.32, o: 176.08, pc: 175.50, t: 1700000000 };
    const result = formatQuote(raw);

    expect(result).to.deep.equal({
      current: 178.42,
      high: 181.62,
      low: 174.32,
      open: 176.08,
      previousClose: 175.50,
      timestamp: 1700000000,
    });
  });

  it('should return null values for missing fields', () => {
    const raw = { c: 100 };
    const result = formatQuote(raw);

    expect(result.current).to.equal(100);
    expect(result.high).to.be.null;
    expect(result.low).to.be.null;
    expect(result.open).to.be.null;
    expect(result.previousClose).to.be.null;
    expect(result.timestamp).to.be.null;
  });

  it('should return null for null input', () => {
    expect(formatQuote(null)).to.be.null;
  });
});

describe('calculateChange', () => {
  it('should return positive change when price goes up', () => {
    const result = calculateChange(150, 100);

    expect(result.change).to.equal(50);
    expect(result.changePercent).to.equal(50);
  });

  it('should return negative change when price goes down', () => {
    const result = calculateChange(80, 100);

    expect(result.change).to.equal(-20);
    expect(result.changePercent).to.equal(-20);
  });

  it('should return zero when price is unchanged', () => {
    const result = calculateChange(100, 100);

    expect(result.change).to.equal(0);
    expect(result.changePercent).to.equal(0);
  });
});
