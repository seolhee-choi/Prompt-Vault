import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { X, Plus } from 'lucide-react';
import { AI_TOOLS, CATEGORIES, type CreatePromptInput, type Prompt } from '../types/prompt';

type Props = { initial?: Prompt | null; onClose: () => void; onSave: (input: CreatePromptInput) => Promise<void> };

export default function PromptEditor({ initial, onClose, onSave }: Props) {
  const [title, setTitle] = useState(initial?.title ?? '');
  const [content, setContent] = useState(initial?.content ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [aiTool, setAiTool] = useState<CreatePromptInput['ai_tool']>(initial?.ai_tool ?? 'ChatGPT');
  const [category, setCategory] = useState<CreatePromptInput['category']>(initial?.category ?? '업무');
  const [tags, setTags] = useState<string[]>(initial?.tags ?? []);
  const [tagInput, setTagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    titleRef.current?.focus();
    return () => dialog.close();
  }, []);

  const keepFocusInDialog = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const controls = event.currentTarget.querySelectorAll<HTMLElement>(
      'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
    );
    const first = controls[0];
    const last = controls[controls.length - 1];
    if (event.shiftKey && event.target === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && event.target === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const tagsWithPendingInput = (): string[] | null => {
    const tag = tagInput.trim().replace(/^#/, '').trim();
    if (!tag || tags.includes(tag)) return tags;
    if (tag.length > 20) { setError('태그는 20자 이내로 입력해주세요.'); return null; }
    if (tags.length >= 10) { setError('태그는 최대 10개까지 등록할 수 있습니다.'); return null; }
    return [...tags, tag];
  };

  const addTag = () => {
    const nextTags = tagsWithPendingInput();
    if (!nextTags) return;
    setTags(nextTags);
    setTagInput('');
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError('');
    if (title.trim().length < 2) { setError('제목은 2자 이상 입력해주세요.'); return; }
    if (!content.trim()) { setError('프롬프트 내용을 입력해주세요.'); return; }
    if (title.trim().length > 100) { setError('제목은 100자 이내로 입력해주세요.'); return; }
    const nextTags = tagsWithPendingInput();
    if (!nextTags) return;
    setSaving(true);
    try {
      await onSave({ title: title.trim(), content: content.trim(), description: description.trim(), ai_tool: aiTool, category, tags: nextTags, is_favorite: initial?.is_favorite ?? false });
    } catch (e) { setError(e instanceof Error ? e.message : '저장 중 오류가 발생했습니다.'); }
    finally { setSaving(false); }
  };

  return (
    <dialog
      ref={dialogRef}
      className="editor-modal"
      aria-labelledby="editor-title"
      onKeyDown={keepFocusInDialog}
      onCancel={(event) => { event.preventDefault(); if (!saving) onClose(); }}
      onClick={(event) => {
        if (saving || event.target !== event.currentTarget) return;
        const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect();
        if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) onClose();
      }}
    >
      <header className="modal-header"><div><p className="eyebrow">PROMPT WORKSPACE</p><h2 id="editor-title">{initial ? '프롬프트 수정' : '새 프롬프트'}</h2></div><button className="icon-button" onClick={onClose} aria-label="닫기" disabled={saving}><X size={20}/></button></header>
      <form onSubmit={submit} className="editor-form">
        <label className="field"><span>프롬프트 제목 <b>*</b></span><input ref={titleRef} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="예: React 코드 리뷰 요청" /></label>
        <div className="field-row">
          <label className="field"><span>AI 서비스</span><select value={aiTool} onChange={(e) => setAiTool(e.target.value as typeof aiTool)}>{AI_TOOLS.map((tool) => <option key={tool}>{tool}</option>)}</select></label>
          <label className="field"><span>카테고리</span><select value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>{CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select></label>
        </div>
        <label className="field"><span>간단한 설명</span><input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={180} placeholder="어떤 상황에서 사용하는 프롬프트인가요?" /></label>
        <label className="field"><span>프롬프트 내용 <b>*</b></span><textarea className="prompt-textarea" value={content} onChange={(e) => setContent(e.target.value)} placeholder={'사용할 프롬프트를 입력하세요.\n\n변수는 {{변수명}} 형식으로 작성하면 편리합니다.'} rows={9}/><small>{content.length.toLocaleString()}자 · {'{{변수명}}'} 형식으로 재사용할 값을 표시할 수 있어요.</small></label>
        <div className="field"><span>태그 <small className="muted-inline">최대 10개</small></span><div className="tag-entry"><input value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); addTag(); } }} placeholder="태그 입력 후 Enter"/><button type="button" className="button button-light button-small" onClick={addTag}><Plus size={15}/> 추가</button></div><div className="tag-list">{tags.map((tag) => <button type="button" className="tag removable" key={tag} onClick={() => setTags((current) => current.filter((t) => t !== tag))}>#{tag}<X size={12}/></button>)}</div></div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer className="modal-actions"><button type="button" className="button button-light" onClick={onClose} disabled={saving}>취소</button><button className="button button-primary" type="submit" disabled={saving}>{saving ? '저장 중...' : initial ? '변경사항 저장' : '프롬프트 저장'}</button></footer>
      </form>
    </dialog>
  );
}
