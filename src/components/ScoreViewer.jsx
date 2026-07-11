import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker

export default function ScoreViewer({ source, page, onPageChange, onDocumentLoad }) {
  const canvasRef = useRef(null)
  const frameRef = useRef(null)
  const [document, setDocument] = useState(null)
  const [status, setStatus] = useState('악보를 여는 중…')

  useEffect(() => {
    let cancelled = false
    const task = pdfjsLib.getDocument({ url: source })
    task.promise
      .then((pdf) => {
        if (cancelled) return
        setDocument(pdf)
        setStatus('')
        onDocumentLoad(pdf.numPages)
      })
      .catch(() => {
        if (!cancelled) setStatus('PDF를 열 수 없습니다. 다른 파일을 선택해 주세요.')
      })
    return () => {
      cancelled = true
      task.destroy()
    }
  }, [source, onDocumentLoad])

  useEffect(() => {
    if (!document || !canvasRef.current || !frameRef.current) return undefined
    let renderTask
    let cancelled = false
    let generation = 0

    const render = async () => {
      const currentGeneration = ++generation
      renderTask?.cancel()
      const pdfPage = await document.getPage(page)
      if (cancelled || currentGeneration !== generation) return
      const base = pdfPage.getViewport({ scale: 1 })
      const frame = frameRef.current
      const availableWidth = Math.max(240, frame.clientWidth - 32)
      const availableHeight = Math.max(320, frame.clientHeight - 32)
      const scale = Math.min(availableWidth / base.width, availableHeight / base.height)
      const viewport = pdfPage.getViewport({ scale })
      const ratio = window.devicePixelRatio || 1
      const canvas = canvasRef.current
      canvas.width = Math.floor(viewport.width * ratio)
      canvas.height = Math.floor(viewport.height * ratio)
      canvas.style.width = `${Math.floor(viewport.width)}px`
      canvas.style.height = `${Math.floor(viewport.height)}px`
      renderTask = pdfPage.render({
        canvasContext: canvas.getContext('2d'),
        viewport,
        transform: ratio === 1 ? null : [ratio, 0, 0, ratio, 0, 0],
      })
      await renderTask.promise
      if (currentGeneration !== generation) return
    }

    render().catch((error) => {
      if (error?.name !== 'RenderingCancelledException') setStatus('이 페이지를 표시할 수 없습니다.')
    })
    const observer = new ResizeObserver(() => render().catch(() => {}))
    observer.observe(frameRef.current)
    return () => {
      cancelled = true
      generation += 1
      observer.disconnect()
      renderTask?.cancel()
    }
  }, [document, page])

  const pageCount = document?.numPages ?? 1

  return (
    <section className="score-stage" aria-label="악보 뷰어">
      <div className="score-toolbar">
        <div>
          <span className="eyebrow">SCORE DECK</span>
          <strong>{status || '악보 준비됨'}</strong>
        </div>
        <div className="page-controls">
          <button type="button" aria-label="이전 페이지" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>←</button>
          <output aria-live="polite"><b>{page}</b><span>/ {pageCount}</span></output>
          <button type="button" aria-label="다음 페이지" disabled={page >= pageCount} onClick={() => onPageChange(page + 1)}>→</button>
        </div>
      </div>
      <div className="paper-frame" ref={frameRef}>
        {status ? <p className="score-status">{status}</p> : null}
        <canvas ref={canvasRef} aria-label={`${page}쪽 악보`} />
      </div>
    </section>
  )
}
