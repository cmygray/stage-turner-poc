import { useCallback, useEffect, useMemo, useState } from 'react'
import ScoreViewer from './components/ScoreViewer.jsx'
import YouTubePanel from './components/YouTubePanel.jsx'
import CueEditor from './components/CueEditor.jsx'
import { findActivePage, METADATA_VERSION, normalizeCues, parseMetadata } from './lib/cues.js'
import { SAMPLE_SESSION } from './sampleSession.js'

export default function App() {
  const [scoreSource, setScoreSource] = useState(SAMPLE_SESSION.score.source)
  const [scoreName, setScoreName] = useState(SAMPLE_SESSION.score.name)
  const [pageCount, setPageCount] = useState(1)
  const [page, setPage] = useState(1)
  const [youtubeUrl, setYoutubeUrl] = useState(SAMPLE_SESSION.youtubeUrl)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [playbackState, setPlaybackState] = useState('ready')
  const [cues, setCues] = useState(() => SAMPLE_SESSION.cues.map((cue) => ({ ...cue })))
  const [autoTurn, setAutoTurn] = useState(true)
  const [notice, setNotice] = useState('샘플이 준비됐습니다. 재생하거나 전환점을 기록하세요.')
  const [recordPulse, setRecordPulse] = useState(false)

  const sortedCues = useMemo(() => [...cues].sort((a, b) => a.time - b.time), [cues])
  const visiblePage = autoTurn && sortedCues.length > 0
    ? findActivePage(sortedCues, currentTime, 1)
    : page
  const handleDocumentLoad = useCallback((count) => {
    setPageCount(count)
    setPage((current) => Math.min(current, count))
    if (scoreSource === SAMPLE_SESSION.score.source && count !== SAMPLE_SESSION.score.pageCount) {
      setCues([])
      setNotice(`샘플 악보가 예상한 ${SAMPLE_SESSION.score.pageCount}쪽과 달라 기본 전환점을 비웠습니다.`)
    }
  }, [scoreSource])
  const handleMediaTime = useCallback((time, mediaDuration) => {
    setCurrentTime(Number.isFinite(time) ? time : 0)
    setDuration(Number.isFinite(mediaDuration) ? mediaDuration : 0)
  }, [])
  const resetMediaClock = useCallback(() => {
    setCurrentTime(0)
    setDuration(0)
    setPlaybackState('ready')
  }, [])
  const handleYoutubeUrl = useCallback((url) => {
    if (url !== youtubeUrl && cues.length > 0 && !window.confirm('다른 YouTube 영상을 불러오면 현재 전환점을 모두 비웁니다. 계속할까요?')) return
    resetMediaClock()
    setYoutubeUrl(url)
    if (url !== youtubeUrl) setCues([])
  }, [cues.length, resetMediaClock, youtubeUrl])
  const handleManualPage = useCallback((nextPage) => {
    setAutoTurn(false)
    setPage(Math.min(pageCount, Math.max(1, nextPage)))
  }, [pageCount])

  const recordCue = useCallback(() => {
    const cue = { id: crypto.randomUUID(), time: Math.round(currentTime * 10) / 10, page: visiblePage }
    setCues((current) => {
      const withoutSameTime = current.filter((item) => item.time !== cue.time)
      return [...withoutSameTime, cue].sort((a, b) => a.time - b.time)
    })
    setRecordPulse(true)
    window.setTimeout(() => setRecordPulse(false), 500)
    setNotice(`${cue.time.toFixed(1)}초에 ${cue.page}쪽을 기록했습니다.`)
  }, [currentTime, visiblePage])

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.target instanceof HTMLInputElement) return
      if (event.key === 'ArrowLeft') handleManualPage(visiblePage - 1)
      if (event.key === 'ArrowRight') handleManualPage(visiblePage + 1)
      if (event.key.toLowerCase() === 'm') recordCue()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [handleManualPage, recordCue, visiblePage])

  const updateCue = (id, patch) => {
    if (patch.time !== undefined && (!Number.isFinite(patch.time) || patch.time < 0)) {
      setNotice('전환 시간은 0 이상의 숫자여야 합니다.')
      return
    }
    if (patch.page !== undefined && (!Number.isInteger(patch.page) || patch.page < 1 || patch.page > pageCount)) {
      setNotice(`페이지는 1부터 ${pageCount} 사이여야 합니다.`)
      return
    }
    if (patch.time !== undefined && cues.some((cue) => cue.id !== id && cue.time === patch.time)) {
      setNotice(`${patch.time.toFixed(1)}초에는 이미 전환점이 있습니다.`)
      return
    }
    setCues((current) => current.map((cue) => cue.id === id ? { ...cue, ...patch } : cue).sort((a, b) => a.time - b.time))
  }

  const chooseScore = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf') || file.size > 100 * 1024 * 1024) {
      setNotice('100MB 이하의 PDF 파일을 선택해 주세요.')
      event.target.value = ''
      return
    }
    if (cues.length > 0 && !window.confirm('새 악보를 열면 현재 전환점이 모두 지워집니다. 계속할까요?')) {
      event.target.value = ''
      return
    }
    setScoreSource((previous) => { if (previous.startsWith('blob:')) URL.revokeObjectURL(previous); return URL.createObjectURL(file) })
    setScoreName(file.name.replace(/\.pdf$/i, ''))
    setPage(1)
    setCues([])
    setNotice('새 악보를 열었습니다. 기존 전환점을 비웠습니다.')
  }

  const importMetadata = async (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('메타데이터 파일은 2MB 이하여야 합니다.')
      const metadata = parseMetadata(await file.text(), pageCount)
      if (cues.length > 0 && !window.confirm('가져온 전환점으로 현재 목록을 교체할까요?')) return
      setCues(metadata.cues)
      setNotice(`${metadata.cues.length}개의 전환점을 가져왔습니다.`)
    } catch (error) {
      setNotice(error.message)
    } finally {
      event.target.value = ''
    }
  }

  const exportMetadata = () => {
    try {
      const validCues = normalizeCues(cues, pageCount)
      const metadata = {
        version: METADATA_VERSION,
        title: scoreName,
        score: { name: scoreName, pageCount },
        media: { type: 'youtube', url: youtubeUrl },
        cues: validCues.map(({ time, page: cuePage }) => ({ time, page: cuePage })),
      }
      const blob = new Blob([JSON.stringify(metadata, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `${scoreName.replace(/[^\p{L}\p{N}]+/gu, '-')}-cues.json`
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
      setNotice('전환점 JSON을 내보냈습니다.')
    } catch (error) {
      setNotice(error.message)
    }
  }

  return (
    <main className={recordPulse ? 'app-shell record-pulse' : 'app-shell'}>
      <header className="topbar">
        <div className="brand"><span>ST</span><div><strong>STAGE TURNER</strong><small>자동 악보 페이지 터너 · PoC 01</small></div></div>
        <div className={`status-chip ${playbackState}`}><i />{playbackState.toUpperCase()}</div>
        <label className="score-file">PDF 악보 변경<input type="file" accept="application/pdf,.pdf" onChange={chooseScore} /></label>
      </header>

      <div className="workspace">
        <ScoreViewer key={scoreSource} source={scoreSource} page={visiblePage} onPageChange={handleManualPage} onDocumentLoad={handleDocumentLoad} />
        <div className="control-rail">
          <CueEditor
            cues={sortedCues}
            pageCount={pageCount}
            currentPage={visiblePage}
            currentTime={currentTime}
            autoTurn={autoTurn}
            onAutoTurn={setAutoTurn}
            onRecord={recordCue}
            onUpdate={updateCue}
            onDelete={(id) => setCues((current) => current.filter((cue) => cue.id !== id))}
            onImport={importMetadata}
            onExport={exportMetadata}
          />
          <YouTubePanel
            youtubeUrl={youtubeUrl}
            onYoutubeUrl={handleYoutubeUrl}
            onTime={handleMediaTime}
            onState={setPlaybackState}
            currentTime={currentTime}
            duration={duration}
          />
        </div>
      </div>

      <footer className="statusbar">
        <span><kbd>←</kbd><kbd>→</kbd> 수동 넘김</span>
        <span><kbd>M</kbd> 현재 전환점 기록</span>
        <output aria-live="polite">{notice}</output>
      </footer>
    </main>
  )
}
