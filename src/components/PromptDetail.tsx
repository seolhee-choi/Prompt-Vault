import { useEffect, useState } from 'react';
import { ArrowLeft, Copy, Star, Pencil, Trash2, Clock3, RotateCcw, Check } from 'lucide-react';
import type { AsyncState, Prompt, PromptVersion } from '../types/prompt';
import { listVersions, restoreVersion } from '../lib/repository';

type Props = { prompt: Prompt; onBack: () => void; onEdit: () => void; onDelete: () => void; onFavorite: () => void; onCopy: () => Promise<boolean>; notify: (message: string) => void; refresh: () => Promise<void> };
const dateFormatter = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short' });
const dateLabel = (value: string) => {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? dateFormatter.format(timestamp) : '날짜 정보 없음';
};

export default function PromptDetail({ prompt, onBack, onEdit, onDelete, onFavorite, onCopy, notify, refresh }: Props) {
  const [versions, setVersions] = useState<AsyncState<PromptVersion[]>>({ status: 'loading' });
  const [versionAttempt, setVersionAttempt] = useState(0);
  const [showVersions, setShowVersions] = useState(false);
  const [copied, setCopied] = useState(false);
  const [restoring, setRestoring] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setVersions({ status: 'loading' });
    listVersions(prompt.id).then((data) => {
      if (active) setVersions({ status: 'success', data });
    }).catch(() => {
      if (active) setVersions({ status: 'error', message: '버전 이력을 불러오지 못했습니다.' });
    });
    return () => { active = false; };
  }, [prompt.id, prompt.updated_at, versionAttempt]);

  const copy = async () => {
    if (await onCopy()) setCopied(true);
  };

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1800);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const restore = async (version: PromptVersion) => {
    if (!window.confirm(`버전 ${version.version_no}의 내용으로 복원할까요? 현재 내용은 새 버전 이력으로 보관됩니다.`)) return;
    setRestoring(version.id);
    try { await restoreVersion(version); await refresh(); notify(`버전 ${version.version_no}으로 복원했습니다.`); }
    catch (e) { notify(e instanceof Error ? e.message : '버전 복원에 실패했습니다.'); }
    finally { setRestoring(null); }
  };

  return <div className="detail-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={17}/> 라이브러리로</button>
    <div className="detail-top"><div><div className="meta-line"><span className="tool-pill">{prompt.ai_tool}</span><span>{prompt.category}</span><span>수정 {dateLabel(prompt.updated_at)}</span></div><h1>{prompt.title}</h1><p className="detail-description">{prompt.description || '설명이 등록되지 않았습니다.'}</p></div><div className="detail-actions"><button className={`icon-button ${prompt.is_favorite ? 'is-favorite' : ''}`} onClick={onFavorite} aria-label="즐겨찾기"><Star size={19} fill={prompt.is_favorite ? 'currentColor' : 'none'}/></button><button className="button button-light" onClick={onEdit}><Pencil size={15}/> 수정</button><button className="icon-button danger-icon" onClick={onDelete} aria-label="삭제"><Trash2 size={18}/></button></div></div>
    <div className="detail-layout"><section className="content-panel"><div className="panel-heading"><div><span className="eyebrow">PROMPT CONTENT</span><h3>프롬프트 내용</h3></div><button className="button button-primary" onClick={copy}>{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? '복사 완료' : '프롬프트 복사'}</button></div><pre className="prompt-content">{prompt.content}</pre><div className="detail-tags">{prompt.tags.map((tag) => <span className="tag" key={tag}>#{tag}</span>)}</div></section>
      <aside className="detail-sidebar">
        <div className="side-card"><h3>사용 정보</h3><div className="info-row"><span>누적 사용</span><strong>{prompt.usage_count}회</strong></div><div className="info-row"><span>최근 사용</span><strong>{prompt.last_used_at ? dateLabel(prompt.last_used_at) : '기록 없음'}</strong></div><div className="info-row"><span>최초 등록</span><strong>{dateLabel(prompt.created_at)}</strong></div></div>
        <div className="side-card">
          <button className="version-toggle" onClick={() => setShowVersions((visible) => !visible)} aria-expanded={showVersions}>
            <span><Clock3 size={17}/> 버전 이력</span><span>{showVersions ? '접기' : '보기'}</span>
          </button>
          {showVersions && <div className="version-list">
            {versions.status === 'loading' && <p className="muted" role="status">이력을 불러오는 중...</p>}
            {versions.status === 'error' && <>
              <p className="muted" role="alert">{versions.message}</p>
              <button className="button button-light button-small" onClick={() => setVersionAttempt((attempt) => attempt + 1)}>다시 시도</button>
            </>}
            {versions.status === 'success' && (versions.data.length === 0
              ? <p className="muted">아직 저장된 이전 버전이 없습니다. 프롬프트를 수정하면 이력이 쌓입니다.</p>
              : versions.data.map((version) => <div className="version-item" key={version.id}>
                <div><strong>버전 {version.version_no}</strong><small>{dateLabel(version.created_at)}</small></div>
                <button className="icon-button" disabled={restoring !== null} onClick={() => void restore(version)} title="이 버전으로 복원"><RotateCcw size={15}/></button>
              </div>))}
          </div>}
        </div>
      </aside>
    </div>
  </div>;
}
