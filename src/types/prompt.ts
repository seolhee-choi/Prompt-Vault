export const AI_TOOLS = ['ChatGPT', 'Claude', 'Gemini', 'Midjourney', 'Cursor', '기타'] as const;
export type AiTool = (typeof AI_TOOLS)[number];

export const CATEGORIES = ['업무', '개발', '글쓰기', '이미지 생성', '분석', '학습', '기타'] as const;
export type PromptCategory = (typeof CATEGORIES)[number];

// Utility Types KPI: 고정된 모든 카테고리의 건수를 빠짐없이 갖는 사전형 타입
export type CategoryCounts = Record<PromptCategory, number>;

export interface Prompt {
  id: string;
  user_id: string;
  title: string;
  content: string;
  description: string;
  ai_tool: AiTool;
  category: PromptCategory;
  tags: string[];
  is_favorite: boolean;
  usage_count: number;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

// Utility Types KPI: 생성·수정·목록 화면에서 필요한 필드만 재사용한다.
export type CreatePromptInput = Omit<Prompt, 'id' | 'user_id' | 'usage_count' | 'last_used_at' | 'created_at' | 'updated_at'>;
export type UpdatePromptInput = Partial<Pick<Prompt, 'title' | 'content' | 'description' | 'ai_tool' | 'category' | 'tags' | 'is_favorite'>>;
export type PromptCardData = Pick<Prompt, 'id' | 'title' | 'description' | 'ai_tool' | 'category' | 'tags' | 'is_favorite' | 'usage_count' | 'updated_at'>;
export type PromptVersion = Pick<Prompt, 'id' | 'title' | 'content' | 'description' | 'ai_tool' | 'category' | 'tags' | 'created_at'> & { prompt_id: string; version_no: number };

// Union & Intersection KPI: 화면 상태를 명시적으로 분리해 불가능한 상태 조합을 방지한다.
export type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; message: string };

export type PromptFilter =
  | { kind: 'all' }
  | { kind: 'favorites' }
  | { kind: 'category'; category: PromptCategory }
  | { kind: 'tool'; tool: AiTool };

export type PromptWithMeta = Prompt & { searchText: string };

// Custom Type Guard KPI: 외부에서 들어온 unknown 데이터를 런타임에 검증한다.
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export function isAiTool(value: unknown): value is AiTool {
  return typeof value === 'string' && (AI_TOOLS as readonly string[]).includes(value);
}

export function isPromptCategory(value: unknown): value is PromptCategory {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value);
}

export function isPrompt(value: unknown): value is Prompt {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.user_id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.content === 'string' &&
    typeof value.description === 'string' &&
    isAiTool(value.ai_tool) &&
    isPromptCategory(value.category) &&
    Array.isArray(value.tags) && value.tags.every((tag) => typeof tag === 'string') &&
    typeof value.is_favorite === 'boolean' &&
    typeof value.usage_count === 'number' && Number.isFinite(value.usage_count) &&
    (value.last_used_at === null || typeof value.last_used_at === 'string') &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
  );
}

export function isPromptArray(value: unknown): value is Prompt[] {
  return Array.isArray(value) && value.every(isPrompt);
}

export function isPromptVersionArray(value: unknown): value is PromptVersion[] {
  return Array.isArray(value) && value.every((item) => {
    if (!isRecord(item)) return false;
    return typeof item.id === 'string' && typeof item.prompt_id === 'string' &&
      typeof item.title === 'string' && typeof item.content === 'string' &&
      typeof item.description === 'string' && isAiTool(item.ai_tool) &&
      isPromptCategory(item.category) && Array.isArray(item.tags) &&
      item.tags.every((tag) => typeof tag === 'string') &&
      typeof item.created_at === 'string' && typeof item.version_no === 'number';
  });
}
