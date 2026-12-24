import { describe, expect, it } from 'vitest';
import { allowedTransitions, canEditDeal, canReadDeal, prepareStageChange, requireActive, requireDate, requiredText, STAGES, type Stage } from '../packages/server/src/workflow';

const today = '2026-12-24';
const lead = { stage: 'new_lead' as Stage, offerAmount: null, contractAmount: null, closingDate: null, lostReason: null };
const offer = { ...lead, stage: 'offer_negotiation' as Stage, offerAmount: '120000.00' };
const contract = { ...offer, stage: 'under_contract' as Stage, contractAmount: '125000.00', closingDate: '2026-12-28' };

describe('deal stage transitions', () => {
  it('permits adjacent moves and an exit to lost, with no reopening of terminal deals', () => {
    expect(STAGES.map((stage) => allowedTransitions(stage))).toEqual([
      ['evaluation', 'lost'], ['new_lead', 'offer_negotiation', 'lost'], ['evaluation', 'under_contract', 'lost'],
      ['offer_negotiation', 'closed', 'lost'], [], [],
    ]);
    expect(() => prepareStageChange(lead, { to: 'closed' }, today)).toThrow('Cannot move');
    expect(() => prepareStageChange({ ...contract, stage: 'closed' }, { to: 'lost' }, today)).toThrow('Cannot move');
    expect(() => prepareStageChange(lead, { to: 'new_lead' }, today)).toThrow('Cannot move');
  });

  it('requires a positive offer when negotiation begins', () => {
    const evaluation = { ...lead, stage: 'evaluation' as Stage };
    for (const offerAmount of [undefined, '0', '-2', '1e3', '123.456', '10000000000']) {
      expect(() => prepareStageChange(evaluation, { to: 'offer_negotiation', offerAmount }, today)).toThrow('Offer amount');
    }
    expect(prepareStageChange(evaluation, { to: 'offer_negotiation', offerAmount: '120000.00' }, today)).toEqual(offer);
  });

  it('requires the contract amount and a valid closing date before contract signing', () => {
    expect(() => prepareStageChange(offer, { to: 'under_contract' }, today)).toThrow('Contract amount');
    expect(() => prepareStageChange(offer, { to: 'under_contract', contractAmount: '125000', closingDate: '2026-02-30' }, today)).toThrow('Closing date');
    expect(prepareStageChange(offer, { to: 'under_contract', contractAmount: '125000.00', closingDate: contract.closingDate }, today)).toEqual(contract);
  });

  it('clears obsolete fields when retreating to negotiation or evaluation', () => {
    expect(prepareStageChange(contract, { to: 'offer_negotiation' }, today)).toEqual(offer);
    expect(prepareStageChange(offer, { to: 'evaluation' }, today)).toEqual({ ...lead, stage: 'evaluation' });
  });

  it('records a real closing date and requires a reason when a deal is lost', () => {
    expect(prepareStageChange(contract, { to: 'closed' }, today).closingDate).toBe(today);
    expect(() => prepareStageChange(contract, { to: 'closed', closingDate: '2026-12-25' }, today)).toThrow('future');
    expect(() => prepareStageChange(contract, { to: 'lost', lostReason: '  ' }, today)).toThrow('Lost reason');
    expect(prepareStageChange(contract, { to: 'lost', lostReason: ' Seller withdrew ' }, today)).toMatchObject({ stage: 'lost', lostReason: 'Seller withdrew', contractAmount: contract.contractAmount });
  });
});

describe('demo roles and task validation', () => {
  it('allows agents to read and edit their own deals and managers to read any deal', () => {
    const daniel = { id: 'daniel', role: 'agent' as const };
    const priya = { id: 'priya', role: 'manager' as const };
    expect(canReadDeal(daniel, 'daniel')).toBe(true);
    expect(canEditDeal(daniel, 'daniel')).toBe(true);
    expect(canReadDeal(daniel, 'alex')).toBe(false);
    expect(canEditDeal(daniel, 'alex')).toBe(false);
    expect(canReadDeal(priya, 'alex')).toBe(true);
    expect(canEditDeal(priya, 'alex')).toBe(false);
  });

  it('rejects empty notes, long actions, invalid dates and tasks on terminal deals', () => {
    expect(requiredText(' Call seller ', 'Action', 200)).toBe('Call seller');
    expect(() => requiredText(' ', 'Note', 4000)).toThrow('Note');
    expect(() => requiredText('x'.repeat(201), 'Action', 200)).toThrow('Action');
    expect(requireDate('2028-02-29', 'Due date')).toBe('2028-02-29');
    expect(() => requireDate('2026-02-29', 'Due date')).toThrow('Due date');
    expect(() => requireActive('lost')).toThrow('pending actions');
    expect(() => requireActive('closed')).toThrow('pending actions');
    expect(() => requireActive('evaluation')).not.toThrow();
  });
});
