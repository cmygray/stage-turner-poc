import { formatTime } from '../lib/cues.js'

export default function CueEditor({ cues, pageCount, currentPage, currentTime, autoTurn, onAutoTurn, onRecord, onUpdate, onDelete, onImport, onExport }) {
  return (
    <aside className="cue-panel" aria-label="페이지 전환점 편집기">
      <div className="cue-heading">
        <div>
          <span className="eyebrow">CUE MEMORY</span>
          <strong>전환점 {cues.length}</strong>
        </div>
        <label className="toggle">
          <input type="checkbox" checked={autoTurn} onChange={(event) => onAutoTurn(event.target.checked)} />
          <span aria-hidden="true" />자동 넘김
        </label>
      </div>

      <button type="button" className="record-button" onClick={onRecord}>
        <i aria-hidden="true" />
        <span>지금 전환점 기록</span>
        <kbd>{formatTime(currentTime)} · P.{currentPage}</kbd>
      </button>

      <p className="cue-help">자동 넘김을 끄고 악보를 수동으로 이동한 뒤, 원하는 재생 시점에 기록하세요.</p>

      <div className="cue-list" aria-label="전환점 목록">
        {cues.length === 0 ? (
          <div className="empty-cues"><b>아직 기록이 없습니다.</b><span>첫 페이지는 재생 시작 시 그대로 유지됩니다.</span></div>
        ) : cues.map((cue, index) => (
          <div className="cue-row" key={cue.id}>
            <span className="cue-index">{String(index + 1).padStart(2, '0')}</span>
            <label>시간<input type="number" min="0" step="0.1" value={cue.time} onChange={(event) => onUpdate(cue.id, { time: Number(event.target.value) })} /></label>
            <label>쪽<input type="number" min="1" max={pageCount} step="1" value={cue.page} onChange={(event) => onUpdate(cue.id, { page: Number(event.target.value) })} /></label>
            <button type="button" className="delete-cue" aria-label={`${formatTime(cue.time)} 전환점 삭제`} onClick={() => onDelete(cue.id)}>×</button>
          </div>
        ))}
      </div>

      <div className="data-actions">
        <label className="secondary-button">JSON 가져오기<input type="file" accept="application/json,.json" onChange={onImport} /></label>
        <button type="button" className="secondary-button" onClick={onExport}>JSON 내보내기</button>
      </div>
    </aside>
  )
}
