import { describe, expect, it } from 'vitest'
import { formatPaise, parseRupeesToPaise } from './price'

describe('formatPaise', () => {
  it('formats integer paise into rupee display strings', () => {
    expect(formatPaise(0)).toBe('₹0.00')
    expect(formatPaise(50)).toBe('₹0.50')
    expect(formatPaise(1999)).toBe('₹19.99')
    expect(formatPaise(150000)).toBe('₹1,500.00')
  })
})

describe('parseRupeesToPaise', () => {
  it('parses valid typed rupee strings into exact integer paise without float math', () => {
    expect(parseRupeesToPaise('0')).toBe(0)
    expect(parseRupeesToPaise('1500')).toBe(150000)
    expect(parseRupeesToPaise('19.99')).toBe(1999)
    expect(parseRupeesToPaise('0.5')).toBe(50)
    expect(parseRupeesToPaise(' 249.50 ')).toBe(24950)
  })

  it('rejects empty, negative, non-numeric, or >2 decimal values', () => {
    expect(() => parseRupeesToPaise('')).toThrow()
    expect(() => parseRupeesToPaise('   ')).toThrow()
    expect(() => parseRupeesToPaise('-10')).toThrow()
    expect(() => parseRupeesToPaise('12.345')).toThrow()
    expect(() => parseRupeesToPaise('19.999')).toThrow()
    expect(() => parseRupeesToPaise('abc')).toThrow()
    expect(() => parseRupeesToPaise('1e3')).toThrow()
    expect(() => parseRupeesToPaise('12.')).toThrow()
  })
})
