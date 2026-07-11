import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { formatTime } from '../lib/cues.js'

let youtubeApiPromise
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (youtubeApiPromise) return youtubeApiPromise
  youtubeApiPromise = new Promise((resolve, reject) => {
    const previousReady = window.onYouTubeIframeAPIReady
    const script = document.createElement('script')
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      youtubeApiPromise = undefined
      script.remove()
      reject(new Error('YouTube 플레이어를 불러오지 못했습니다.'))
    }
    window.onYouTubeIframeAPIReady = () => {
      previousReady?.()
      resolve(window.YT)
    }
    document.head.append(script)
  })
  return youtubeApiPromise
}

function extractVideoId(url) {
  try {
    const parsed = new URL(url)
    if (parsed.hostname === 'youtu.be') return parsed.pathname.slice(1).split('/')[0]
    if (parsed.hostname === 'youtube.com' || parsed.hostname.endsWith('.youtube.com')) {
      return parsed.searchParams.get('v') || parsed.pathname.split('/embed/')[1]?.split('/')[0]
    }
  } catch {
    return null
  }
  return null
}

function YouTubePlayer({ url, onTime, onState, onError }) {
  const mountRef = useRef(null)
  const playerRef = useRef(null)
  const videoId = useMemo(() => extractVideoId(url), [url])

  useEffect(() => {
    if (!videoId) { onError(); return undefined }
    let disposed = false
    let interval
    const mountNode = mountRef.current
    const target = document.createElement('div')
    mountNode.replaceChildren(target)
    loadYouTubeApi()
      .then((YT) => {
        if (disposed) return
        playerRef.current = new YT.Player(target, {
          host: 'https://www.youtube-nocookie.com',
          videoId,
          playerVars: { playsinline: 1, origin: window.location.origin },
          events: {
            onReady: (event) => onTime(event.target.getCurrentTime(), event.target.getDuration()),
            onStateChange: (event) => {
              const state = event.data === 1 ? 'playing' : event.data === 0 ? 'ended' : event.data === 3 ? 'buffering' : 'paused'
              onState(state)
              onTime(event.target.getCurrentTime(), event.target.getDuration())
            },
            onError,
            onAutoplayBlocked: () => onState('blocked'),
          },
        })
        interval = window.setInterval(() => {
          const player = playerRef.current
          try {
            if (player?.getCurrentTime) onTime(player.getCurrentTime(), player.getDuration())
          } catch {
            window.clearInterval(interval)
          }
        }, 120)
      })
      .catch(onError)
    return () => {
      disposed = true
      window.clearInterval(interval)
      playerRef.current?.destroy?.()
      playerRef.current = null
      mountNode.replaceChildren()
    }
  }, [videoId, onError, onState, onTime])

  if (!videoId) return <p className="media-error">올바른 YouTube 주소를 입력해 주세요.</p>
  return <div className="youtube-frame" ref={mountRef} />
}

export default function YouTubePanel({ youtubeUrl, onYoutubeUrl, onTime, onState, currentTime, duration }) {
  const [draftUrl, setDraftUrl] = useState(youtubeUrl)
  const [error, setError] = useState('')
  const stableError = useCallback((event) => {
    const detail = event instanceof Error ? ` (${event.message})` : ''
    setError(`YouTube를 재생할 수 없습니다. 주소와 네트워크를 확인해 주세요.${detail}`)
    onState('error')
    onTime(0, 0)
  }, [onState, onTime])

  return (
    <section className="youtube-panel" aria-label="YouTube 플레이어">
      <div className="media-heading">
        <div>
          <span className="eyebrow">TIME SOURCE</span>
          <strong>YouTube</strong>
        </div>
        <div className="transport-clock" aria-label="재생 시간">
          <span>{formatTime(currentTime)}</span><small>/ {formatTime(duration)}</small>
        </div>
      </div>
      <form className="youtube-input" onSubmit={(event) => { event.preventDefault(); setError(''); onYoutubeUrl(draftUrl) }}>
        <label htmlFor="youtube-url">YouTube URL</label>
        <input id="youtube-url" value={draftUrl} onChange={(event) => setDraftUrl(event.target.value)} />
        <button type="submit">불러오기</button>
      </form>
      <YouTubePlayer key={youtubeUrl} url={youtubeUrl} onTime={onTime} onState={onState} onError={stableError} />
      {error ? <p className="media-error" role="alert">{error}</p> : null}
    </section>
  )
}
