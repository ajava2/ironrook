import { describe, expect, it } from 'vitest';
import { fmtClock, fmtNum, fmtSigned, parseDecimal, plural, searchKey } from '../../src/core/format';

describe('formatos en español', () => {
  it('coma decimal y punto de millar', () => {
    expect(fmtNum(22.5)).toBe('22,5');
    expect(fmtNum(12345.678, 1)).toBe('12.345,7');
    expect(fmtNum(-1.26, 1)).toBe('−1,3');
    expect(fmtNum(-0.001)).toBe('0');
    expect(fmtSigned(0.3)).toBe('+0,3');
    expect(fmtSigned(0)).toBe('0');
    expect(plural(1, 'serie', 'series')).toBe('1 serie');
  });
  it('reloj', () => {
    expect([0, 65, 3723].map(fmtClock)).toEqual(['0:00', '1:05', '1:02:03']);
  });
  it('lee coma y punto, y no inventa un número con el campo vacío', () => {
    expect(['22,5', '22.5', '5,', ' 7 '].map(parseDecimal)).toEqual([22.5, 22.5, 5, 7]);
    expect(['', ',', '1,2,3', 'abc', '-4'].map(parseDecimal)).toEqual([undefined, undefined, undefined, undefined, undefined]);
  });
  it('busca sin tildes', () => {
    expect(searchKey(' Jalón al Glúteo ')).toBe('jalon al gluteo');
  });
});
