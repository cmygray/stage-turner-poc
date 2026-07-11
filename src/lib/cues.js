export const METADATA_VERSION = 1
export const MAX_CUES = 5000

export function findActivePage(cues, currentTime, fallbackPage = 1) {
  let page = fallbackPage
  for (const cue of cues) {
    if (cue.time > currentTime) break
    page = cue.page
  }
  return page
}

export function normalizeCues(cues, pageCount) {
  if (!Array.isArray(cues)) throw new Error('전환점 목록이 없습니다.')
  if (cues.length > MAX_CUES) throw new Error(`전환점은 최대 ${MAX_CUES}개까지 불러올 수 있습니다.`)

  const normalized = cues.map((cue, index) => {
    const time = Number(cue.time)
    const page = Number(cue.page)
    if (!Number.isFinite(time) || time < 0) throw new Error(`${index + 1}번 전환점의 시간이 올바르지 않습니다.`)
    if (!Number.isInteger(page) || page < 1 || page > pageCount) {
      throw new Error(`${index + 1}번 전환점의 페이지가 악보 범위를 벗어납니다.`)
    }
    return {
      id: typeof cue.id === 'string' ? cue.id : crypto.randomUUID(),
      time: Math.round(time * 100) / 100,
      page,
    }
  })

  normalized.sort((a, b) => a.time - b.time || a.page - b.page)
  for (let index = 1; index < normalized.length; index += 1) {
    if (normalized[index - 1].time === normalized[index].time) {
      throw new Error(`${normalized[index].time.toFixed(2)}초에 전환점이 중복됩니다.`)
    }
  }
  return normalized
}

export function parseMetadata(text, pageCount) {
  let parsed
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('JSON 파일을 읽을 수 없습니다.')
  }
  if (parsed.version !== METADATA_VERSION) throw new Error(`지원하지 않는 메타데이터 버전입니다: ${parsed.version ?? '없음'}`)
  if (!parsed.score || typeof parsed.score.name !== 'string') throw new Error('악보 정보가 없습니다.')
  if (parsed.score.pageCount !== pageCount) {
    throw new Error(`이 메타데이터는 ${parsed.score.pageCount}쪽 악보용입니다. 현재 악보는 ${pageCount}쪽입니다.`)
  }
  return { ...parsed, cues: normalizeCues(parsed.cues, pageCount) }
}

export function formatTime(seconds) {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0)
  const minutes = Math.floor(safe / 60)
  const remainder = safe - minutes * 60
  return `${String(minutes).padStart(2, '0')}:${remainder.toFixed(1).padStart(4, '0')}`
}
