import type { CreatePromptInput, Prompt, PromptVersion, UpdatePromptInput } from '../types/prompt';
import { isPrompt, isPromptArray, isPromptVersionArray } from '../types/prompt';
import { isSupabaseConfigured, supabase } from './supabase';

const LEGACY_PROMPTS_KEY = 'prompt-vault-demo-prompts-v1';
const LEGACY_VERSIONS_PREFIX = 'prompt-vault-demo-versions-';
const WORKSPACE_KEY = 'prompt-vault-demo-workspace-v2';
const DEMO_USER_ID = 'demo-user';
type DemoWorkspace = { prompts: Prompt[]; versions: Record<string, PromptVersion[]> };

const seedPrompts: Prompt[] = [
  {
    id: 'demo-1', user_id: DEMO_USER_ID, title: '요구사항 분석 및 기능 명세서 작성',
    content: '너는 10년 경력의 시니어 서비스 기획자야. 다음 요구사항을 분석하고, 기능 목록과 예외 케이스, 수용 기준을 표로 정리해줘.\n\n[요구사항]\n{{요구사항 입력}}',
    description: '아이디어를 개발 가능한 요구사항과 수용 기준으로 구체화할 때 사용', ai_tool: 'ChatGPT', category: '업무',
    tags: ['기획', '요구사항', '문서화'], is_favorite: true, usage_count: 8,
    last_used_at: new Date(Date.now() - 86400000).toISOString(), created_at: new Date(Date.now() - 86400000 * 8).toISOString(), updated_at: new Date(Date.now() - 86400000).toISOString(),
  },
  {
    id: 'demo-2', user_id: DEMO_USER_ID, title: 'React 컴포넌트 코드 리뷰',
    content: '다음 React + TypeScript 코드를 리뷰해줘.\n1. 타입 안정성\n2. 불필요한 렌더링\n3. 예외 처리\n4. 가독성과 유지보수성\n\n문제점, 발생 가능한 영향, 개선 코드를 구분해서 설명해줘.\n\n[코드]\n{{코드 입력}}',
    description: 'React 및 TypeScript 코드의 품질을 점검하는 프롬프트', ai_tool: 'Claude', category: '개발',
    tags: ['React', 'TypeScript', '코드리뷰'], is_favorite: false, usage_count: 3,
    last_used_at: new Date(Date.now() - 3600000 * 5).toISOString(), created_at: new Date(Date.now() - 86400000 * 4).toISOString(), updated_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
  {
    id: 'demo-3', user_id: DEMO_USER_ID, title: '블로그 글 초안 작성',
    content: '아래 주제로 초보자도 이해할 수 있는 기술 블로그 초안을 작성해줘. 먼저 핵심 개념을 설명하고, 실제 코드 예시와 주의사항을 포함해줘. 과장된 표현은 피하고 자연스러운 한국어로 작성해줘.\n\n[주제]\n{{주제 입력}}',
    description: '기술 학습 내용을 블로그 형태로 정리할 때 사용', ai_tool: 'Gemini', category: '글쓰기',
    tags: ['블로그', '기술문서'], is_favorite: false, usage_count: 1,
    last_used_at: null, created_at: new Date(Date.now() - 86400000 * 2).toISOString(), updated_at: new Date(Date.now() - 86400000 * 2).toISOString(),
  },
];

function readDemo(): DemoWorkspace {
  try {
    const stored = localStorage.getItem(WORKSPACE_KEY);
    if (stored !== null) {
      const { prompts, versions } = JSON.parse(stored) as { prompts: unknown; versions: unknown };
      if (!isPromptArray(prompts) || !versions || typeof versions !== 'object' || Array.isArray(versions)) throw new Error();
      const history = Object.fromEntries(Object.entries(versions).map(([id, items]: [string, unknown]) => {
        if (!isPromptVersionArray(items)) throw new Error();
        return [id, items];
      }));
      return { prompts, versions: history };
    }

    const legacy = localStorage.getItem(LEGACY_PROMPTS_KEY);
    const prompts: unknown = legacy === null ? seedPrompts : JSON.parse(legacy);
    if (!isPromptArray(prompts)) throw new Error();
    const versions = Object.fromEntries(prompts.flatMap(({ id }) => {
      const raw = localStorage.getItem(`${LEGACY_VERSIONS_PREFIX}${id}`);
      if (raw === null) return [];
      const items: unknown = JSON.parse(raw);
      if (!isPromptVersionArray(items)) throw new Error();
      return [[id, items]];
    }));
    return { prompts, versions };
  } catch {
    throw new Error('브라우저에 저장된 데이터를 읽지 못했습니다. 기존 데이터는 그대로 보관되어 있습니다.');
  }
}

function writeDemo(workspace: DemoWorkspace) {
  // Commit the prompts and all their versions in one storage write.
  localStorage.setItem(WORKSPACE_KEY, JSON.stringify(workspace));
  try {
    for (let index = localStorage.length - 1; index >= 0; index -= 1) {
      const key = localStorage.key(index);
      if (key === LEGACY_PROMPTS_KEY || key?.startsWith(LEGACY_VERSIONS_PREFIX)) localStorage.removeItem(key);
    }
  } catch {
    // A successful write is authoritative even if the browser blocks legacy cleanup.
  }
}

export async function listPrompts(userId: string): Promise<Prompt[]> {
  if (!isSupabaseConfigured || !supabase) return readDemo().prompts;
  const { data, error } = await supabase.from('prompts').select('*').eq('user_id', userId).order('updated_at', { ascending: false });
  if (error) throw error;
  if (!isPromptArray(data)) throw new Error('서버에서 예상하지 못한 프롬프트 데이터가 반환되었습니다. 새로고침 후에도 반복되면 관리자에게 알려주세요.');
  return data;
}

export async function createPrompt(userId: string, input: CreatePromptInput): Promise<Prompt> {
  if (!isSupabaseConfigured || !supabase) {
    const workspace = readDemo();
    const item: Prompt = { ...input, id: crypto.randomUUID(), user_id: DEMO_USER_ID, usage_count: 0, last_used_at: null, created_at: new Date().toISOString(), updated_at: new Date().toISOString() };
    writeDemo({ ...workspace, prompts: [item, ...workspace.prompts] });
    return item;
  }
  const { data, error } = await supabase.from('prompts').insert({ ...input, user_id: userId }).select().single();
  if (error) throw error;
  if (!isPrompt(data)) throw new Error('저장 결과의 데이터 형식이 올바르지 않습니다.');
  return data;
}

export async function updatePrompt(id: string, input: UpdatePromptInput): Promise<Prompt> {
  if (!isSupabaseConfigured || !supabase) {
    const { prompts, versions } = readDemo();
    const before = prompts.find((item) => item.id === id);
    if (!before) throw new Error('수정할 프롬프트를 찾을 수 없습니다.');
    const contentChanged = (
      (input.title !== undefined && input.title !== before.title) ||
      (input.content !== undefined && input.content !== before.content) ||
      (input.description !== undefined && input.description !== before.description) ||
      (input.ai_tool !== undefined && input.ai_tool !== before.ai_tool) ||
      (input.category !== undefined && input.category !== before.category) ||
      (input.tags !== undefined && JSON.stringify(input.tags) !== JSON.stringify(before.tags))
    );
    if (contentChanged) {
      const oldVersions = versions[id] ?? [];
      const versionNo = oldVersions.reduce((latest, version) => Math.max(latest, version.version_no), 0) + 1;
      const snapshot: PromptVersion = { id: crypto.randomUUID(), prompt_id: id, version_no: versionNo, title: before.title, content: before.content, description: before.description, ai_tool: before.ai_tool, category: before.category, tags: before.tags, created_at: new Date().toISOString() };
      versions[id] = [snapshot, ...oldVersions];
    }
    const updated = { ...before, ...input, updated_at: new Date().toISOString() };
    writeDemo({ prompts: prompts.map((item) => item.id === id ? updated : item), versions });
    return updated;
  }
  const { data, error } = await supabase.from('prompts').update(input).eq('id', id).select().single();
  if (error) throw error;
  if (!isPrompt(data)) throw new Error('수정 결과의 데이터 형식이 올바르지 않습니다.');
  return data;
}

export async function deletePrompt(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const { prompts, versions } = readDemo();
    delete versions[id];
    writeDemo({ prompts: prompts.filter((item) => item.id !== id), versions });
    return;
  }
  const { error } = await supabase.from('prompts').delete().eq('id', id);
  if (error) throw error;
}

export async function markPromptUsed(prompt: Prompt): Promise<Prompt> {
  return updatePrompt(prompt.id, { });
}

export async function incrementPromptUsage(id: string): Promise<void> {
  if (!isSupabaseConfigured || !supabase) {
    const workspace = readDemo();
    const prompts = workspace.prompts.map((item) => item.id === id ? { ...item, usage_count: item.usage_count + 1, last_used_at: new Date().toISOString() } : item);
    writeDemo({ ...workspace, prompts });
    return;
  }
  const { data, error } = await supabase.rpc('increment_prompt_usage', { target_prompt_id: id });
  if (error) throw error;
  if (data === null) throw new Error('사용 기록을 업데이트하지 못했습니다.');
}

export async function listVersions(promptId: string): Promise<PromptVersion[]> {
  if (!isSupabaseConfigured || !supabase) return readDemo().versions[promptId] ?? [];
  const { data, error } = await supabase.from('prompt_versions').select('*').eq('prompt_id', promptId).order('version_no', { ascending: false });
  if (error) throw error;
  if (!isPromptVersionArray(data)) throw new Error('버전 데이터 형식이 올바르지 않습니다.');
  return data;
}

export async function restoreVersion(version: PromptVersion): Promise<Prompt> {
  return updatePrompt(version.prompt_id, {
    title: version.title, content: version.content, description: version.description,
    ai_tool: version.ai_tool, category: version.category, tags: version.tags,
  });
}
