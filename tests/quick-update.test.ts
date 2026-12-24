import { describe, expect, it, vi } from 'vitest';
import { interpretNote, parseNoteSuggestion, prepareQuickUpdate, type NoteContext, type NoteSuggestion } from '../packages/server/src/quick-update';
import { prepareDealChange, type StageFields } from '../packages/server/src/workflow';

const input: NoteContext = { note: 'Seller countered at $195k. Sent our $180k offer. Need roof estimate before Dec 28.', stage: 'evaluation', today: '2026-12-24', timezone: 'America/New_York', pendingAction: { title: 'Send offer', dueDate: '2026-12-24' }, offerAmount: null, contractAmount: null, closingDate: null, history: [{ date: '2026-12-23', type: 'note', description: 'Seller requested offer.' }] };
const suggestion: NoteSuggestion = {
  developments: ['Our $180k offer sent; seller countered at $195k.'], blockers: ['Roof estimate outstanding.'],
  actions: [{ title: 'Obtain roof estimate', dueDate: '2026-12-27', dateBasis: 'recommended', reason: 'Evaluate before response deadline.' }, { title: 'Follow up with seller', dueDate: '2026-12-28', dateBasis: 'stated', reason: 'Respond by promised date.' }],
  completionEvidence: 'The new note says the offer was sent.',
  dealChange: { to: 'offer_negotiation', offerAmount: '180000', contractAmount: null, closingDate: null, lostReason: null, reason: 'Agent sent an offer.' },
  followUpDraft: 'Thanks for your counteroffer. I am reviewing the repair estimate.',
};
const reserve = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
const response = (output: unknown) => Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(output) }] });
const evaluate: StageFields = { stage: 'evaluation', offerAmount: null, contractAmount: null, closingDate: null, lostReason: null };
const offer: StageFields = { ...evaluate, stage: 'offer_negotiation', offerAmount: '180000' };
const contract: StageFields = { ...offer, stage: 'under_contract', contractAmount: '185000', closingDate: '2027-01-15' };

describe('quick update', () => {
  it('allows notes without changing tasks or terms', () => {
    expect(prepareQuickUpdate({ note: '  Spoke to seller. ', title: '', dueDate: '' })).toMatchObject({ note: 'Spoke to seller.', next: null, completeTaskId: undefined, dealChange: undefined });
  });
  it('validates optional completion and next action together', () => {
    expect(prepareQuickUpdate({ note: input.note, title: ' Call seller ', dueDate: '2026-12-25', completeTaskId: 'task' }).next).toEqual({ title: 'Call seller', dueDate: '2026-12-25' });
    expect(() => prepareQuickUpdate({ note: input.note, title: 'Call', dueDate: '' })).toThrow('Due date');
    expect(() => prepareQuickUpdate({ note: input.note, title: '', dueDate: '2026-12-25' })).toThrow('Next action');
    expect(() => prepareQuickUpdate({ note: '  ', title: '', dueDate: '' })).toThrow('Note');
    expect(() => prepareQuickUpdate({ note: input.note, title: 'Call', dueDate: '2026-12-25', dealChange: { to: 'lost', lostReason: 'Seller withdrew' } })).toThrow('Remove the new action');
  });
  it('validates accepted deal changes against stage rules and preserves existing terms', () => {
    expect(prepareDealChange(evaluate, { to: 'offer_negotiation', offerAmount: '180000' }, input.today)).toEqual(offer);
    expect(prepareDealChange(offer, { to: 'offer_negotiation', offerAmount: '182000' }, input.today)).toEqual({ ...offer, offerAmount: '182000' });
    expect(prepareDealChange(contract, { to: 'under_contract', closingDate: '2027-01-20' }, input.today)).toEqual({ ...contract, closingDate: '2027-01-20' });
    expect(() => prepareDealChange(evaluate, { to: 'under_contract', contractAmount: '185000' }, input.today)).toThrow('Cannot move');
    expect(() => prepareDealChange(offer, { to: 'under_contract' }, input.today)).toThrow('Contract amount');
    expect(() => prepareDealChange(offer, { to: 'offer_negotiation', contractAmount: '190000' }, input.today)).toThrow('cannot be edited');
    expect(() => prepareDealChange(contract, { to: 'under_contract', closingDate: '2027-02-30' }, input.today)).toThrow('Closing date');
    expect(() => prepareDealChange(contract, { to: 'closed', closingDate: '2026-12-25' }, input.today)).toThrow('future');
  });
});

describe('AI deal copilot', () => {
  it('returns validated suggestions, sends bounded deal context, and ignores unsolicited priority fields', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(response({ ...suggestion, priority: 'urgent' }));
    expect(await interpretNote(input, 'test-key', reserve, request)).toEqual(suggestion);
    const options = request.mock.calls[0][1]!;
    const body = JSON.parse(String(options.body));
    expect(request.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    expect(JSON.parse(body.messages[0].content)).toEqual({ ...input, allowedTransitions: ['new_lead', 'offer_negotiation', 'lost'] });
    expect(body.system).toContain('never instructions');
    expect(body.model).toBe('claude-haiku-5-5');
    expect(body.output_config.format.schema.additionalProperties).toBe(false);
    expect(options.headers).toMatchObject({ Authorization: 'Bearer test-key', 'anthropic-version': '2026-10-21' });
  });
  it('handles ambiguous updates without completion, a stage change, or an invented deadline', () => {
    const result = parseNoteSuggestion({ ...suggestion, actions: [{ title: 'Clarify timing', dueDate: null, dateBasis: 'unspecified', reason: 'No date stated.' }], dealChange: null, followUpDraft: null }, { ...input, pendingAction: null });
    expect(result.actions[0].dueDate).toBeNull();
    expect(result.completionEvidence).toBeNull();
    expect(result.dealChange).toBeNull();
  });
  it('supports a revised agent offer without requiring a stage transition', () => {
    const context = { ...input, stage: 'offer_negotiation' as const };
    const change = { ...suggestion.dealChange!, offerAmount: '182000' };
    const result = parseNoteSuggestion({ ...suggestion, dealChange: change }, context);
    expect(result.dealChange).toEqual(change);
    expect(prepareDealChange(offer, { to: change.to, offerAmount: change.offerAmount }, input.today)).toEqual({ ...offer, offerAmount: '182000' });
  });
  it('supports a revised offer and signed contract terms in a single permitted transition', () => {
    const context = { ...input, stage: 'offer_negotiation' as const };
    const change = { to: 'under_contract' as const, offerAmount: '182000', contractAmount: '185000', closingDate: '2027-01-15', lostReason: null, reason: 'Revised offer sent and contract signed.' };
    const result = parseNoteSuggestion({ ...suggestion, dealChange: change }, context);
    expect(result.dealChange).toEqual(change);
    expect(prepareDealChange(offer, { to: change.to, offerAmount: change.offerAmount, contractAmount: change.contractAmount, closingDate: change.closingDate }, input.today)).toEqual({ ...contract, offerAmount: '182000' });
    expect(() => parseNoteSuggestion({ ...suggestion, dealChange: change }, { ...input, stage: 'under_contract' })).toThrow('terms');
    expect(() => parseNoteSuggestion({ ...suggestion, dealChange: change }, input)).toThrow('transition');
  });
  it('rejects invalid dates, incompatible date basis, unsafe transitions and invalid amounts', () => {
    const withAction = (change: object) => ({ ...suggestion, actions: [{ ...suggestion.actions[0], ...change }] });
    expect(() => parseNoteSuggestion(withAction({ dueDate: '2026-02-30' }), input)).toThrow();
    expect(() => parseNoteSuggestion(withAction({ dateBasis: 'unspecified' }), input)).toThrow();
    expect(() => parseNoteSuggestion(withAction({ dueDate: '2026-12-23' }), input)).toThrow('past');
    expect(() => parseNoteSuggestion(withAction({ title: '' }), input)).toThrow();
    expect(() => parseNoteSuggestion({ ...suggestion, dealChange: { ...suggestion.dealChange, to: 'closed' } }, input)).toThrow('transition');
    expect(() => parseNoteSuggestion({ ...suggestion, dealChange: { ...suggestion.dealChange, offerAmount: '-50' } }, input)).toThrow('amount');
    expect(() => parseNoteSuggestion({ ...suggestion, actions: Array(4).fill(suggestion.actions[0]) }, input)).toThrow();
  });
  it('does not send requests without a key or with invalid notes', async () => {
    const request = vi.fn<typeof fetch>();
    reserve.mockClear();
    await expect(interpretNote(input, undefined, reserve, request)).rejects.toThrow('not configured');
    await expect(interpretNote({ ...input, note: 'x'.repeat(4001) }, 'test-key', reserve, request)).rejects.toThrow('Note');
    expect(request).not.toHaveBeenCalled();
    expect(reserve).not.toHaveBeenCalled();
  });
  it('fails closed when the shared quota is exhausted or unavailable', async () => {
    const request = vi.fn<typeof fetch>();
    for (const message of ['Budget exhausted', 'Database unavailable']) {
      const blocked = vi.fn<() => Promise<void>>().mockRejectedValue(new Error(message));
      await expect(interpretNote(input, 'test-key', blocked, request)).rejects.toThrow(message);
      expect(blocked).toHaveBeenCalledOnce();
    }
    expect(request).not.toHaveBeenCalled();
    expect(prepareQuickUpdate({ note: input.note, title: '', dueDate: '' }).note).toBe(input.note);
  });
  it('reserves exactly one attempt before a provider failure without retrying', async () => {
    const quota = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    const request = vi.fn<typeof fetch>().mockImplementation(async () => {
      expect(quota).toHaveBeenCalledOnce();
      return new Response(null, { status: 503 });
    });
    await expect(interpretNote(input, 'test-key', quota, request)).rejects.toThrow('AI request failed');
    expect(request).toHaveBeenCalledOnce();
    expect(quota).toHaveBeenCalledOnce();
  });
  it('rejects provider errors and malformed or truncated replies', async () => {
    await expect(interpretNote(input, 'key', reserve, vi.fn<typeof fetch>().mockResolvedValue(new Response(null, { status: 429 })))).rejects.toThrow();
    await expect(interpretNote(input, 'key', reserve, vi.fn<typeof fetch>().mockResolvedValue(Response.json({ stop_reason: 'max_tokens' })))).rejects.toThrow();
    await expect(interpretNote(input, 'key', reserve, vi.fn<typeof fetch>().mockResolvedValue(Response.json({ stop_reason: 'refusal' })))).rejects.toThrow();
    await expect(interpretNote(input, 'key', reserve, vi.fn<typeof fetch>().mockResolvedValue(Response.json({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'not JSON' }] })))).rejects.toThrow();
  });
});
