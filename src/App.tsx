import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { ChevronDown, CircleHelp, FileText, Folder, LayoutDashboard, LogOut, Menu, Plus, Search, Sparkles, Star, X, Clock3, Copy, Pencil, ArrowUpDown, Check, LockKeyhole } from 'lucide-react';
import PromptEditor from './components/PromptEditor';
import PromptDetail from './components/PromptDetail';
import { createPrompt, deletePrompt, incrementPromptUsage, listPrompts, updatePrompt } from './lib/repository';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { CATEGORIES, AI_TOOLS, type AsyncState, type CreatePromptInput, type Prompt, type PromptFilter, type PromptWithMeta, type CategoryCounts } from './types/prompt';
import type { Session } from '@supabase/supabase-js';

const dateShort = (value: string) => new Intl.DateTimeFormat('ko-KR', { month: 'short', day: 'numeric' }).format(new Date(value));
const timeAgo = (value: string | null) => {
  if (!value) return '사용 기록 없음';
  const diff = Date.now() - new Date(value).getTime();
  if (!Number.isFinite(diff) || diff < 0) return '방금 전';
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return '방금 전'; if (hours < 24) return `${hours}시간 전`;
  const days = Math.floor(hours / 24); return days < 7 ? `${days}일 전` : dateShort(value);
};

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(!isSupabaseConfigured);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    if (!supabase) return;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      setAuthReady(true);
      if (nextSession) setPassword('');
    });
    return () => listener.subscription.unsubscribe();
  }, []);

  const signIn = async (event: FormEvent) => {
    event.preventDefault(); setAuthError(''); setAuthBusy(true);
    try {
      if (!supabase) return;
      const result = authMode === 'signin'
        ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
        : await supabase.auth.signUp({ email: email.trim(), password });
      if (result.error) throw result.error;
      if (authMode === 'signup' && !result.data.session) setAuthError('가입 확인 메일을 보냈습니다. 이메일 인증 후 로그인해주세요.');
    } catch (e) { setAuthError(e instanceof Error ? e.message : '인증 중 오류가 발생했습니다.'); }
    finally { setAuthBusy(false); }
  };

  if (!authReady) return <div className="screen-center"><div className="loader"/><p>계정을 확인하고 있어요...</p></div>;
  if (isSupabaseConfigured && !session) return <div className="auth-screen"><div className="auth-card"><div className="brand-mark large"><Sparkles size={25}/></div><p className="eyebrow">YOUR PERSONAL PROMPT LIBRARY</p><h1>{authMode === 'signin' ? 'Prompt Vault에 로그인' : '새 계정 만들기'}</h1><p className="auth-sub">자주 사용하는 AI 프롬프트를 한곳에서 관리하세요.</p><form onSubmit={signIn} className="auth-form"><label className="field"><span>이메일</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" autoComplete="email"/></label><label className="field"><span>비밀번호</span><input type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} placeholder="6자 이상" autoComplete={authMode === 'signin' ? 'current-password' : 'new-password'}/></label>{authError && <p className="form-error">{authError}</p>}<button className="button button-primary full" disabled={authBusy}>{authBusy ? '처리 중...' : authMode === 'signin' ? '로그인' : '회원가입'}</button></form><p className="auth-switch">{authMode === 'signin' ? '아직 계정이 없나요?' : '이미 계정이 있나요?'} <button onClick={() => { setAuthMode(authMode === 'signin' ? 'signup' : 'signin'); setAuthError(''); }}>{authMode === 'signin' ? '회원가입' : '로그인'}</button></p><p className="auth-foot"><LockKeyhole size={13}/> 개인 프롬프트는 계정별로 안전하게 분리됩니다.</p></div></div>;

  const userId = session?.user.id ?? 'demo-user';
  return <PromptWorkspace key={userId} userId={userId}/>;
}

function PromptWorkspace({ userId }: { userId: string }) {
  const [dataState, setDataState] = useState<AsyncState<Prompt[]>>({ status: 'loading' });
  const [filter, setFilter] = useState<PromptFilter>({ kind: 'all' });
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<'recent' | 'oldest' | 'popular' | 'title'>('recent');
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<Prompt | null>(null);
  const [selected, setSelected] = useState<Prompt | null>(null);
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const latestRefresh = useRef(0);

  const notify = useCallback((message: string, error = false) => { setToast({ message, error }); }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const refresh = useCallback(async () => {
    const request = ++latestRefresh.current;
    setDataState({ status: 'loading' });
    try {
      const prompts = await listPrompts(userId);
      if (request === latestRefresh.current) setDataState({ status: 'success', data: prompts });
    } catch (error) {
      if (request === latestRefresh.current) {
        setDataState({ status: 'error', message: error instanceof Error ? error.message : '데이터를 불러오지 못했습니다.' });
      }
    }
  }, [userId]);

  useEffect(() => { void refresh(); }, [refresh]);

  const prompts = dataState.status === 'success' ? dataState.data : [];
  const categoryCounts = useMemo<CategoryCounts>(() => {
    const counts = Object.fromEntries(CATEGORIES.map((category) => [category, 0])) as CategoryCounts;
    prompts.forEach((prompt) => { counts[prompt.category] += 1; });
    return counts;
  }, [prompts]);
  const filteredPrompts = useMemo(() => {
    const needle = search.trim().toLocaleLowerCase();
    const indexed: PromptWithMeta[] = prompts.map((prompt) => ({ ...prompt, searchText: [prompt.title, prompt.content, prompt.description, prompt.category, prompt.ai_tool, ...prompt.tags].join(' ').toLocaleLowerCase() }));
    const result = indexed.filter((prompt) => {
      const matchesFilter = filter.kind === 'all' ||
        (filter.kind === 'favorites' && prompt.is_favorite) ||
        (filter.kind === 'category' && prompt.category === filter.category) ||
        (filter.kind === 'tool' && prompt.ai_tool === filter.tool);
      return matchesFilter && (!needle || prompt.searchText.includes(needle));
    });
    return result.sort((a, b) => {
      if (sort === 'oldest') return a.created_at.localeCompare(b.created_at);
      if (sort === 'popular') return b.usage_count - a.usage_count;
      if (sort === 'title') return a.title.localeCompare(b.title, 'ko');
      return b.updated_at.localeCompare(a.updated_at);
    });
  }, [prompts, filter, search, sort]);

  const savePrompt = async (input: CreatePromptInput) => {
    if (editing) await updatePrompt(editing.id, input);
    else await createPrompt(userId, input);
    setEditorOpen(false); setEditing(null); await refresh(); notify(editing ? '프롬프트를 수정했습니다.' : '새 프롬프트를 저장했습니다.');
  };

  const removePrompt = async (prompt: Prompt) => {
    if (!window.confirm(`'${prompt.title}' 프롬프트를 삭제할까요? 삭제한 데이터는 복구할 수 없습니다.`)) return;
    try { await deletePrompt(prompt.id); setSelected(null); await refresh(); notify('프롬프트를 삭제했습니다.'); }
    catch (e) { notify(e instanceof Error ? e.message : '삭제에 실패했습니다.'); }
  };

  const toggleFavorite = async (prompt: Prompt) => {
    try { await updatePrompt(prompt.id, { is_favorite: !prompt.is_favorite }); await refresh(); if (selected?.id === prompt.id) setSelected((current) => current ? { ...current, is_favorite: !current.is_favorite } : current); }
    catch (e) { notify(e instanceof Error ? e.message : '즐겨찾기 변경에 실패했습니다.'); }
  };

  const copyPrompt = async (prompt: Prompt) => {
    try {
      await navigator.clipboard.writeText(prompt.content);
    } catch {
      notify('복사에 실패했습니다. 브라우저의 클립보드 권한을 확인해주세요.', true);
      return false;
    }

    try {
      await incrementPromptUsage(prompt.id);
      await refresh();
      notify('프롬프트를 복사했습니다.');
    } catch {
      notify('프롬프트는 복사했지만 사용 기록을 저장하지 못했습니다.', true);
    }
    return true;
  };

  const startEdit = (prompt: Prompt) => { setEditing(prompt); setEditorOpen(true); };
  const openNew = () => { setEditing(null); setEditorOpen(true); };

  const signOut = async () => {
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch {
      notify('로그아웃에 실패했습니다. 연결을 확인하고 다시 시도해주세요.', true);
    }
  };
  const setCategoryFilter = (category: typeof CATEGORIES[number]) => { setFilter({ kind: 'category', category }); setSelected(null); setMobileNavOpen(false); };
  const pageTitle = filter.kind === 'favorites' ? '즐겨찾기' : filter.kind === 'category' ? filter.category : filter.kind === 'tool' ? filter.tool : '전체 프롬프트';

  const currentPrompt = selected ? prompts.find((item) => item.id === selected.id) ?? selected : null;

  return <div className="app-shell">
    <Sidebar filter={filter} setFilter={(value) => { setFilter(value); setSelected(null); }} prompts={prompts} categoryCounts={categoryCounts} onNew={openNew} onSignOut={signOut} demo={!isSupabaseConfigured} mobileOpen={mobileNavOpen} closeMobile={() => setMobileNavOpen(false)}/>
    <main className="main-area">
      <Topbar search={search} setSearch={(value) => { setSearch(value); setSelected(null); }} onMenu={() => setMobileNavOpen(true)} onNew={openNew}/>
      {currentPrompt ? (
        <PromptDetail
          prompt={currentPrompt}
          onBack={() => setSelected(null)}
          onEdit={() => startEdit(currentPrompt)}
          onDelete={() => void removePrompt(currentPrompt)}
          onFavorite={() => void toggleFavorite(currentPrompt)}
          onCopy={() => copyPrompt(currentPrompt)}
          notify={notify}
          refresh={refresh}
        />
      ) : <div className="page-content">
        {!isSupabaseConfigured && <div className="demo-banner"><Sparkles size={16}/><span><strong>미리보기 모드</strong> — 현재 데이터는 이 브라우저에만 저장됩니다. Supabase를 연결하면 계정 기반으로 동기화됩니다.</span></div>}
        <section className="welcome-row"><div><p className="eyebrow">PROMPT WORKSPACE</p><h1>{filter.kind === 'all' ? '나만의 AI 프롬프트 보관함' : pageTitle}</h1><p className="muted">필요한 프롬프트를 빠르게 찾고, 언제든 다시 사용하세요.</p></div><button className="button button-primary" onClick={openNew}><Plus size={17}/> 프롬프트 추가</button></section>
        <section className="stats-grid"><StatCard icon={<FileText size={18}/>} label="전체 프롬프트" value={prompts.length} tone="blue"/><StatCard icon={<Star size={18}/>} label="즐겨찾기" value={prompts.filter((p) => p.is_favorite).length} tone="amber"/><StatCard icon={<Folder size={18}/>} label="사용 카테고리" value={new Set(prompts.map((p) => p.category)).size} tone="violet"/><StatCard icon={<Copy size={18}/>} label="누적 사용" value={prompts.reduce((sum, p) => sum + p.usage_count, 0)} tone="green"/></section>
        {filter.kind === 'all' && !search && <section className="category-strip"><div className="section-title"><div><h2>카테고리 바로가기</h2><p>목적에 맞는 프롬프트를 찾아보세요.</p></div></div><div className="category-chips">{CATEGORIES.map((category) => <button key={category} className="category-chip" onClick={() => setCategoryFilter(category)}><span className="category-dot"/>{category}<small>{categoryCounts[category]}</small></button>)}</div></section>}
        <section className="library-section"><div className="section-title"><div><h2>{pageTitle}</h2><p>{filteredPrompts.length}개의 프롬프트</p></div><div className="list-controls"><label className="sort-select"><ArrowUpDown size={15}/><select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}><option value="recent">최근 수정순</option><option value="oldest">오래된순</option><option value="popular">사용 많은순</option><option value="title">이름순</option></select><ChevronDown size={14}/></label></div></div>
          {dataState.status === 'loading' && <div className="loading-panel"><div className="loader"/>프롬프트를 불러오는 중...</div>}
          {dataState.status === 'error' && <div className="empty-state"><CircleHelp size={30}/><h3>데이터를 불러오지 못했어요</h3><p>{dataState.message}</p><button className="button button-light" onClick={() => void refresh()}>다시 시도</button></div>}
          {dataState.status === 'success' && filteredPrompts.length === 0 && <div className="empty-state"><div className="empty-icon"><Search size={25}/></div><h3>{search ? '검색 결과가 없습니다' : '아직 프롬프트가 없어요'}</h3><p>{search ? '다른 검색어나 필터를 사용해보세요.' : '자주 사용하는 프롬프트를 첫 번째로 저장해보세요.'}</p>{!search && <button className="button button-primary" onClick={openNew}><Plus size={16}/> 첫 프롬프트 등록</button>}</div>}
          {dataState.status === 'success' && filteredPrompts.length > 0 && <div className="prompt-grid">{filteredPrompts.map((prompt) => <PromptCard key={prompt.id} prompt={prompt} onOpen={() => setSelected(prompt)} onFavorite={() => void toggleFavorite(prompt)} onCopy={() => void copyPrompt(prompt)} onEdit={() => startEdit(prompt)}/>)}</div>}
        </section>
        <footer className="page-footer">Prompt Vault <span>·</span> Your prompts, organized.</footer>
      </div>}
    </main>
    {editorOpen && <PromptEditor initial={editing} onClose={() => { setEditorOpen(false); setEditing(null); }} onSave={savePrompt}/>}
    {toast && <div className={toast.error ? 'toast toast-error' : 'toast'} role="status">{toast.error ? <X size={16} aria-hidden /> : <Check size={16} aria-hidden />}{toast.message}</div>}
  </div>;
}

function Sidebar({ filter, setFilter, prompts, categoryCounts, onNew, onSignOut, demo, mobileOpen, closeMobile }: { filter: PromptFilter; setFilter: (value: PromptFilter) => void; prompts: Prompt[]; categoryCounts: CategoryCounts; onNew: () => void; onSignOut: () => void; demo: boolean; mobileOpen: boolean; closeMobile: () => void }) {
  const isActive = (kind: PromptFilter['kind']) => filter.kind === kind;
  return <><div className={`sidebar-scrim ${mobileOpen ? 'visible' : ''}`} onClick={closeMobile}/><aside className={`sidebar ${mobileOpen ? 'mobile-open' : ''}`}><div className="brand-row"><div className="brand-mark"><Sparkles size={19}/></div><div><strong>Prompt Vault</strong><small>AI PROMPT LIBRARY</small></div><button className="mobile-close" onClick={closeMobile}><X size={19}/></button></div><button className="sidebar-add" onClick={() => { onNew(); closeMobile(); }}><Plus size={17}/> 새 프롬프트</button><nav className="side-nav"><span className="nav-label">WORKSPACE</span><button className={`nav-item ${isActive('all') ? 'active' : ''}`} onClick={() => { setFilter({ kind: 'all' }); closeMobile(); }}><LayoutDashboard size={17}/>전체 프롬프트<span className="nav-count">{prompts.length}</span></button><button className={`nav-item ${isActive('favorites') ? 'active' : ''}`} onClick={() => { setFilter({ kind: 'favorites' }); closeMobile(); }}><Star size={17}/>즐겨찾기<span className="nav-count">{prompts.filter((p) => p.is_favorite).length}</span></button><div className="nav-divider"/><span className="nav-label">CATEGORIES</span>{CATEGORIES.map((category) => <button key={category} className={`nav-item ${filter.kind === 'category' && filter.category === category ? 'active' : ''}`} onClick={() => { setFilter({ kind: 'category', category }); closeMobile(); }}><Folder size={16}/>{category}<span className="nav-count">{categoryCounts[category]}</span></button>)}<div className="nav-divider"/><span className="nav-label">AI TOOLS</span>{AI_TOOLS.map((tool) => <button key={tool} className={`nav-item ${filter.kind === 'tool' && filter.tool === tool ? 'active' : ''}`} onClick={() => { setFilter({ kind: 'tool', tool }); closeMobile(); }}><span className="tool-dot"/>{tool}<span className="nav-count">{prompts.filter((p) => p.ai_tool === tool).length}</span></button>)}</nav><div className="sidebar-bottom">{demo ? <div className="demo-profile"><div className="avatar">D</div><div><strong>Demo Workspace</strong><small>브라우저 저장 모드</small></div></div> : <button className="profile-row" onClick={onSignOut}><div className="avatar">{(prompts[0]?.user_id ?? 'U').slice(0, 1).toUpperCase()}</div><div><strong>내 워크스페이스</strong><small>로그아웃</small></div><LogOut size={16}/></button>}<div className="sidebar-version">PROMPT VAULT <span>v1.0.0</span></div></div></aside></>;
}

function Topbar({ search, setSearch, onMenu, onNew }: { search: string; setSearch: (value: string) => void; onMenu: () => void; onNew: () => void }) {
  return <header className="topbar"><button className="mobile-menu" onClick={onMenu}><Menu size={20}/></button><div className="global-search"><Search size={17}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="프롬프트 검색... (제목, 내용, 태그)"/></div><div className="topbar-right"><span className="secure-label"><LockKeyhole size={14}/> Private workspace</span><button className="topbar-add" onClick={onNew}><Plus size={16}/></button></div></header>;
}

function StatCard({ icon, label, value, tone }: { icon: ReactNode; label: string; value: number; tone: string }) {
  return <div className="stat-card"><div className={`stat-icon ${tone}`}>{icon}</div><div><span>{label}</span><strong>{value.toLocaleString()}</strong></div></div>;
}

function PromptCard({ prompt, onOpen, onFavorite, onCopy, onEdit }: { prompt: Prompt; onOpen: () => void; onFavorite: () => void; onCopy: () => void; onEdit: () => void }) {
  return <article className="prompt-card"><div className="card-topline"><span className="tool-pill">{prompt.ai_tool}</span><button className={`favorite-button ${prompt.is_favorite ? 'selected' : ''}`} onClick={onFavorite} aria-label="즐겨찾기"><Star size={17} fill={prompt.is_favorite ? 'currentColor' : 'none'}/></button></div><button className="card-main" onClick={onOpen}><h3>{prompt.title}</h3><p>{prompt.description || prompt.content.slice(0, 105)}</p></button><div className="card-tags">{prompt.tags.slice(0, 3).map((tag) => <span className="tag" key={tag}>#{tag}</span>)}{prompt.tags.length > 3 && <span className="more-tags">+{prompt.tags.length - 3}</span>}</div><div className="card-footer"><div><span className="category-label">{prompt.category}</span><span className="used-label"><Clock3 size={12}/>{timeAgo(prompt.last_used_at)}</span></div><div className="card-actions"><button onClick={onEdit} aria-label="수정" title="수정"><Pencil size={15}/></button><button onClick={onCopy} aria-label="복사" title="복사"><Copy size={15}/></button></div></div></article>;
}
