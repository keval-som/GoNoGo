import type { activities, deals, properties, tasks, users } from './schema';

type Stage = NonNullable<typeof deals.$inferInsert.stage>;
type Scenario = [property: string, stage: Stage, stageDays: number, idleDays: number, nextAction: string | null, dueIn: number | null, closingIn?: number];

export interface SeedProperty {
  id: string; address: string; city: string; state: string; zip: string;
  property_type: string; beds: number; baths: number; sqft: number; year_built: number;
  lot_sqft: number; list_price: number; arv_estimate: number; repair_estimate: number;
  rent_estimate_monthly: number; days_listed: number; status: string; source: string;
}

const timezone = 'America/New_York';
const day = 86_400_000;
const seedId = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const alexProperties = new Set(['P006', 'P007', 'P013', 'P014', 'P020', 'P024', 'P025', 'P028']);

// Explicit synthetic scenarios, independent of the supplied listing status.
const scenarios: Scenario[] = [
  ['P005', 'new_lead', 0, 0, 'Contact homeowner about the inquiry', 0],
  ['P006', 'new_lead', 1, 1, 'Make first outreach call', 0],
  ['P008', 'new_lead', 4, 4, 'Call seller to qualify the lead', -2],
  ['P015', 'new_lead', 3, 3, null, null],
  ['P018', 'new_lead', 0, 0, 'Confirm seller availability', 1],
  ['P029', 'new_lead', 2, 1, 'Return seller callback', 0],
  ['P001', 'evaluation', 8, 6, 'Review property condition with seller', -2],
  ['P002', 'evaluation', 3, 1, 'Schedule property visit', 0],
  ['P004', 'evaluation', 12, 1, 'Review repair estimate', 2],
  ['P007', 'evaluation', 2, 1, 'Confirm access for property visit', 1],
  ['P010', 'evaluation', 7, 6, 'Request missing property details', -1],
  ['P013', 'evaluation', 4, 2, 'Review recent comparable sales', 3],
  ['P017', 'evaluation', 1, 0, null, null],
  ['P021', 'evaluation', 5, 2, 'Prepare initial offer', 0],
  ['P003', 'offer_negotiation', 14, 5, 'Follow up on counteroffer', -3],
  ['P011', 'offer_negotiation', 2, 1, 'Confirm offer was received', 0],
  ['P019', 'offer_negotiation', 11, 1, 'Discuss revised terms with seller', 1],
  ['P020', 'offer_negotiation', 5, 4, 'Call seller about pending response', -1],
  ['P024', 'offer_negotiation', 3, 0, 'Check status of signed offer', 2],
  ['P026', 'offer_negotiation', 1, 1, 'Present offer to homeowner', 0],
  ['P027', 'offer_negotiation', 7, 3, 'Follow up on proposed closing date', -1],
  ['P009', 'under_contract', 9, 2, 'Confirm closing documents', 0, 1],
  ['P012', 'under_contract', 14, 8, 'Check outstanding title issue', -3, -1],
  ['P022', 'under_contract', 5, 1, 'Confirm inspection completion', 2, 5],
  ['P025', 'under_contract', 10, 1, 'Confirm title company has contract', 3, 12],
  ['P028', 'closed', 5, 5, null, null, -5],
  ['P030', 'closed', 12, 12, null, null, -12],
  ['P014', 'lost', 8, 8, null, null],
  ['P016', 'lost', 4, 4, null, null],
  ['P023', 'lost', 2, 2, null, null],
];

const stageLabels: Record<Stage, string> = {
  new_lead: 'New Lead', evaluation: 'Evaluation', offer_negotiation: 'Offer & Negotiation',
  under_contract: 'Under Contract', closed: 'Closed', lost: 'Lost',
};
const activeStages: Stage[] = ['new_lead', 'evaluation', 'offer_negotiation', 'under_contract'];
const firstNames = ['Morgan', 'Jordan', 'Casey', 'Taylor', 'Jamie', 'Avery', 'Riley', 'Cameron', 'Sam', 'Drew'];
const lastNames = ['Ellis', 'Parker', 'Reed'];

function calendarDay(now: Date, offset: number) {
  const fields = new Intl.DateTimeFormat('en-US', { timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(now);
  const part = (type: string) => fields.find((field) => field.type === type)!.value;
  return new Date(Date.UTC(+part('year'), +part('month') - 1, +part('day') + offset)).toISOString().slice(0, 10);
}

export function buildSeedData(input: SeedProperty[], now: Date) {
  const byId = new Map(input.map((property) => [property.id, property]));
  if (input.length !== scenarios.length || byId.size !== input.length || scenarios.some(([id]) => !byId.has(id))) {
    throw new Error('Expected the 30 provided properties with their original identifiers');
  }
  const seedUsers: (typeof users.$inferInsert)[] = [
    { id: seedId(1), name: 'Daniel', role: 'agent', timezone },
    { id: seedId(2), name: 'Alex', role: 'agent', timezone },
    { id: seedId(3), name: 'Priya', role: 'manager', timezone },
  ];
  const seedProperties: (typeof properties.$inferInsert)[] = input.map((p) => ({
    id: p.id, address: p.address, city: p.city, state: p.state, zip: p.zip,
    propertyType: p.property_type, beds: p.beds, baths: String(p.baths), sqft: p.sqft,
    yearBuilt: p.year_built, lotSqft: p.lot_sqft, listPrice: String(p.list_price),
    arvEstimate: String(p.arv_estimate), repairEstimate: String(p.repair_estimate),
    rentEstimateMonthly: String(p.rent_estimate_monthly), daysListed: p.days_listed,
    listingStatus: p.status, source: p.source,
  }));
  const seedDeals: (typeof deals.$inferInsert)[] = [];
  const seedTasks: (typeof tasks.$inferInsert)[] = [];
  const seedActivities: (typeof activities.$inferInsert)[] = [];
  const ago = (days: number) => new Date(now.getTime() - days * day);

  for (const [id, stage, stageDays, idleDays, nextAction, dueIn, closingIn] of scenarios) {
    const p = byId.get(id)!;
    const number = Number(id.slice(1));
    const dealId = seedId(1000 + number);
    const agentId = seedId(alexProperties.has(id) ? 2 : 1);
    const terminal = stage === 'closed' || stage === 'lost';
    const path: Stage[] = stage === 'closed' ? [...activeStages, 'closed']
      : stage === 'lost' ? [...activeStages.slice(0, 3), 'lost']
        : activeStages.slice(0, activeStages.indexOf(stage) + 1);
    const stageEnteredAt = ago(stageDays);
    const createdAt = ago(stageDays + (path.length - 1) * 2);
    const lastActivityAt = ago(idleDays);
    const offerAmount = path.includes('offer_negotiation') ? String(Math.round(p.list_price * 0.9 / 100) * 100) : null;
    const contractAmount = path.includes('under_contract') ? String(Math.round(p.list_price * 0.92 / 100) * 100) : null;
    const closingDate = closingIn === undefined ? null : calendarDay(now, closingIn);
    const lostReason = stage === 'lost' ? (id === 'P014' ? 'Seller chose another buyer' : id === 'P016' ? 'Seller declined proposed terms' : 'Seller decided not to sell') : null;
    seedDeals.push({
      id: dealId, propertyId: id, agentId,
      sellerName: `${firstNames[(number - 1) % firstNames.length]} ${lastNames[Math.floor((number - 1) / 10)]}`,
      sellerContact: `seller-${id.toLowerCase()}@example.invalid`, stage, offerAmount, contractAmount,
      closingDate, lostReason, stageEnteredAt, lastActivityAt, createdAt, updatedAt: lastActivityAt,
    });
    let event = 0;
    const addActivity = (type: typeof activities.$inferInsert.type, description: string, createdAt: Date, metadata?: Record<string, unknown>) => {
      seedActivities.push({ id: seedId(10000 + number * 100 + event++), dealId, userId: agentId, type, description, createdAt, metadata });
    };
    addActivity('deal_created', 'Homeowner inquiry recorded.', createdAt);
    path.slice(1).forEach((to, i) => {
      const from = path[i];
      const metadata: Record<string, unknown> = { from, to };
      if (to === 'offer_negotiation') metadata.offerAmount = offerAmount;
      if (to === 'under_contract') Object.assign(metadata, { contractAmount, closingDate });
      if (to === 'lost') metadata.reason = lostReason;
      addActivity('stage_changed', `${stageLabels[from]} → ${stageLabels[to]}`, ago(stageDays + (path.length - i - 2) * 2), metadata);
    });
    if (!terminal && idleDays < stageDays) {
      const note = stage === 'new_lead' ? 'Initial outreach attempted; waiting for a response.'
        : stage === 'evaluation' ? 'Reviewed property information and discussed outstanding details.'
          : stage === 'offer_negotiation' ? 'Discussed the current offer with the seller; terms remain open.'
            : 'Checked progress on closing requirements with the transaction team.';
      addActivity(stage === 'evaluation' ? 'property_review' : 'contact', note, lastActivityAt);
    }
    if (!terminal && nextAction !== null && dueIn !== null) {
      const taskId = seedId(2000 + number);
      const dueDate = calendarDay(now, dueIn);
      // Scheduling administratively does not extend the inactivity clock.
      // For overdue tasks, schedule them on or before their due date.
      const taskCreatedAt = new Date(Math.min(lastActivityAt.getTime(), ago(Math.max(0, -dueIn)).getTime()));
      seedTasks.push({ id: taskId, dealId, title: nextAction, dueDate, status: 'pending', createdAt: taskCreatedAt });
      addActivity('task_scheduled', `Next action: ${nextAction}`, taskCreatedAt, { taskId, dueDate });
    }
  }
  return { users: seedUsers, properties: seedProperties, deals: seedDeals, tasks: seedTasks, activities: seedActivities };
}
