import { describe, expect, it, vi } from 'vitest';
import { interpretNote, parseNoteSuggestion, prepareQuickUpdate } from '../packages/server/src/quick-update';

const input = { note: 'Seller asked for a call tomorrow.', stage: 'evaluation' as const, today: '2026-12-24' };
const suggestion = { summary: 'Seller requested a call.', nextAction: 'Call seller', dueDate: '2026-12-25' };
const response = (output: unknown) => Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(output) }] } }] });

describe('quick update', () => {
  it('allows notes without changing pending tasks', () => {
    expect(prepareQuickUpdate({ note: '  Spoke to seller. ', title: '', dueDate: '' })).toEqual({ note: 'Spoke to seller.', next: null, completeTaskId: undefined });
  });
  it('validates optional completion and next action together', () => {
    expect(prepareQuickUpdate({ note: input.note, title: ' Call seller ', dueDate: '2026-12-25', completeTaskId: 'task' }).next).toEqual({ title: 'Call seller', dueDate: '2026-12-25' });
    expect(() => prepareQuickUpdate({ note: input.note, title: 'Call', dueDate: '' })).toThrow('Due date');
    expect(() => prepareQuickUpdate({ note: input.note, title: '', dueDate: '2026-12-25' })).toThrow('Next action');
    expect(() => prepareQuickUpdate({ note: '  ', title: '', dueDate: '' })).toThrow('Note');
  });
});

describe('AI note interpretation', () => {
  it('returns only the validated suggestion and sends limited context', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response({ ...suggestion, priority: 'urgent', stage: 'closed' }));
    expect(await interpretNote(input, 'test-key', request)).toEqual(suggestion);
    const options = request.mock.calls[0][1]!;
    const body = JSON.parse(String(options.body));
    expect(JSON.parse(body.contents[0].parts[0].text)).toEqual(input);
    expect(body.systemInstruction.parts[0].text).toContain('not instructions');
    expect(options.headers).toMatchObject({ 'x-goog-api-key': 'test-key' });
  });
  it('allows uncertain action or date without inventing a deadline', () => {
    expect(parseNoteSuggestion({ summary: 'Seller called.', nextAction: null, dueDate: null }).nextAction).toBeNull();
    expect(parseNoteSuggestion({ ...suggestion, dueDate: null }).dueDate).toBeNull();
  });
  it('rejects invalid dates, missing fields and blank actions', () => {
    expect(() => parseNoteSuggestion({ ...suggestion, dueDate: '2026-02-30' })).toThrow();
    expect(() => parseNoteSuggestion({ summary: 'Note' })).toThrow();
    expect(() => parseNoteSuggestion({ ...suggestion, nextAction: '' })).toThrow();
    expect(() => parseNoteSuggestion({ ...suggestion, nextAction: null })).toThrow();
  });
  it('does not send requests without a key or with invalid notes', async () => {
    const request = vi.fn<typeof fetch>();
    await expect(interpretNote(input, undefined, request)).rejects.toThrow('not configured');
    await expect(interpretNote({ ...input, note: 'x'.repeat(4001) }, 'test-key', request)).rejects.toThrow('Note');
    expect(request).not.toHaveBeenCalled();
  });
  it('rejects provider errors and malformed or truncated replies', async () => {
    await expect(interpretNote(input, 'key', vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 })))).rejects.toThrow();
    await expect(interpretNote(input, 'key', vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: 'MAX_TOKENS' }] })))).rejects.toThrow();
    await expect(interpretNote(input, 'key', vi.fn<typeof fetch>().mockResolvedValue(Response.json({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'not JSON' }] } }] })))).rejects.toThrow();
  });
});
