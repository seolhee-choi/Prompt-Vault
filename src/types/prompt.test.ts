import { describe, expect, it } from 'vitest';
import { isAiTool, isPrompt, isPromptArray, isPromptCategory, type Prompt } from './prompt';

const validPrompt: Prompt = {
  id: 'id-1', user_id: 'user-1', title: '테스트 프롬프트', content: '테스트 내용', description: '',
  ai_tool: 'ChatGPT', category: '개발', tags: ['typescript'], is_favorite: false,
  usage_count: 0, last_used_at: null, created_at: '2026-01-01T00:00:00.000Z', updated_at: '2026-01-01T00:00:00.000Z',
};

describe('Prompt type guards', () => {
  it('허용된 AI 도구와 카테고리를 확인한다', () => {
    expect(isAiTool('ChatGPT')).toBe(true);
    expect(isAiTool('Unknown AI')).toBe(false);
    expect(isPromptCategory('개발')).toBe(true);
    expect(isPromptCategory('기타아님')).toBe(false);
  });
  it('정상적인 Prompt 객체를 통과시킨다', () => {
    expect(isPrompt(validPrompt)).toBe(true);
    expect(isPromptArray([validPrompt])).toBe(true);
  });
  it('필수 필드 또는 필드 타입이 잘못된 객체를 거부한다', () => {
    expect(isPrompt({ ...validPrompt, usage_count: 'many' })).toBe(false);
    expect(isPrompt({ ...validPrompt, ai_tool: 'Unknown AI' })).toBe(false);
    expect(isPrompt({ ...validPrompt, tags: ['ok', 123] })).toBe(false);
    expect(isPromptArray([validPrompt, { ...validPrompt, id: 123 }])).toBe(false);
    expect(isPrompt(null)).toBe(false);
  });
});
