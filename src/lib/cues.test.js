import { describe, expect, it } from 'vitest'
import { findActivePage, formatTime, MAX_CUES, normalizeCues, parseMetadata } from './cues.js'
import { SAMPLE_SESSION } from '../sampleSession.js'

describe('findActivePage', () => {
  const cues = [{ time: 0, page: 1 }, { time: 12.5, page: 2 }, { time: 30, page: 3 }]
  it('finds the latest cue at or before the media clock', () => {
    expect(findActivePage(cues, 12.5)).toBe(2)
    expect(findActivePage(cues, 29.9)).toBe(2)
    expect(findActivePage(cues, 31)).toBe(3)
  })
  it('supports seeking backwards', () => expect(findActivePage(cues, 2)).toBe(1))
  it('reaches pages 2, 3, and 4 at the 10, 20, and 30 second sample cues', () => {
    expect(findActivePage(SAMPLE_SESSION.cues, 9.9)).toBe(1)
    expect(findActivePage(SAMPLE_SESSION.cues, 10)).toBe(2)
    expect(findActivePage(SAMPLE_SESSION.cues, 19.9)).toBe(2)
    expect(findActivePage(SAMPLE_SESSION.cues, 20)).toBe(3)
    expect(findActivePage(SAMPLE_SESSION.cues, 29.9)).toBe(3)
    expect(findActivePage(SAMPLE_SESSION.cues, 30)).toBe(4)
  })
})

describe('metadata validation', () => {
  it('sorts valid cues', () => expect(normalizeCues([{ time: 4, page: 2 }, { time: 0, page: 1 }], 2).map((cue) => cue.time)).toEqual([0, 4]))
  it('rejects duplicate times', () => expect(() => normalizeCues([{ time: 1, page: 1 }, { time: 1, page: 2 }], 2)).toThrow('중복'))
  it('rejects pages outside the score', () => expect(() => normalizeCues([{ time: 1, page: 3 }], 2)).toThrow('범위'))
  it('rejects an abusive cue count', () => expect(() => normalizeCues(Array.from({ length: MAX_CUES + 1 }, (_, time) => ({ time, page: 1 })), 2)).toThrow('최대'))
  it('rejects metadata for a different score length', () => {
    const text = JSON.stringify({ version: 1, score: { name: 'x', pageCount: 5 }, cues: [] })
    expect(() => parseMetadata(text, 4)).toThrow('현재 악보는 4쪽')
  })
})

it('formats the transport clock', () => expect(formatTime(65.24)).toBe('01:05.2'))
