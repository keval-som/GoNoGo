import { sql } from 'drizzle-orm';
import { check, date, index, integer, jsonb, numeric, pgEnum, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['agent', 'manager']);
export const dealStage = pgEnum('deal_stage', ['new_lead', 'evaluation', 'offer_negotiation', 'under_contract', 'closed', 'lost']);
export const taskStatus = pgEnum('task_status', ['pending', 'completed', 'cancelled']);
export const activityType = pgEnum('activity_type', [
  'deal_created', 'stage_changed', 'note', 'contact', 'property_review', 'offer_updated',
  'task_scheduled', 'task_rescheduled', 'task_completed',
]);

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  role: userRole('role').notNull(),
  timezone: text('timezone').notNull(),
});

// Shared demo budget, independent of browser identity or serverless instance.
export const aiUsage = pgTable('ai_usage', {
  scope: text('scope').primaryKey(),
  day: date('day').notNull(),
  dailyCount: integer('daily_count').notNull(),
  totalCount: integer('total_count').notNull(),
}, (table) => [check('ai_usage_counts_valid', sql`${table.dailyCount} >= 0 AND ${table.totalCount} >= ${table.dailyCount}`)]);

export const properties = pgTable('properties', {
  id: text('id').primaryKey(),
  address: text('address').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  zip: text('zip').notNull(),
  propertyType: text('property_type').notNull(),
  beds: integer('beds').notNull(),
  baths: numeric('baths', { precision: 3, scale: 1 }).notNull(),
  sqft: integer('sqft').notNull(),
  yearBuilt: integer('year_built').notNull(),
  lotSqft: integer('lot_sqft').notNull(),
  listPrice: numeric('list_price', { precision: 12, scale: 2 }).notNull(),
  arvEstimate: numeric('arv_estimate', { precision: 12, scale: 2 }).notNull(),
  repairEstimate: numeric('repair_estimate', { precision: 12, scale: 2 }).notNull(),
  rentEstimateMonthly: numeric('rent_estimate_monthly', { precision: 12, scale: 2 }).notNull(),
  daysListed: integer('days_listed').notNull(),
  listingStatus: text('listing_status').notNull(),
  source: text('source').notNull(),
});

export const deals = pgTable('deals', {
  id: uuid('id').primaryKey().defaultRandom(),
  propertyId: text('property_id').notNull().references(() => properties.id),
  agentId: uuid('agent_id').notNull().references(() => users.id),
  sellerName: text('seller_name').notNull(),
  sellerContact: text('seller_contact'),
  stage: dealStage('stage').notNull().default('new_lead'),
  offerAmount: numeric('offer_amount', { precision: 12, scale: 2 }),
  contractAmount: numeric('contract_amount', { precision: 12, scale: 2 }),
  closingDate: date('closing_date', { mode: 'string' }),
  lostReason: text('lost_reason'),
  stageEnteredAt: timestamp('stage_entered_at', { withTimezone: true }).notNull().defaultNow(),
  lastActivityAt: timestamp('last_activity_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('deals_agent_stage_idx').on(table.agentId, table.stage),
  check('deals_offer_required', sql`${table.stage} NOT IN ('offer_negotiation', 'under_contract', 'closed') OR (${table.offerAmount} IS NOT NULL AND ${table.offerAmount} > 0)`),
  check('deals_contract_required', sql`${table.stage} NOT IN ('under_contract', 'closed') OR (${table.contractAmount} IS NOT NULL AND ${table.contractAmount} > 0 AND ${table.closingDate} IS NOT NULL)`),
  check('deals_lost_reason_required', sql`${table.stage} <> 'lost' OR (${table.lostReason} IS NOT NULL AND length(trim(${table.lostReason})) > 0)`),
]);

export const tasks = pgTable('tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  dealId: uuid('deal_id').notNull().references(() => deals.id),
  title: text('title').notNull(),
  dueDate: date('due_date', { mode: 'string' }).notNull(),
  status: taskStatus('status').notNull().default('pending'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  completedAt: timestamp('completed_at', { withTimezone: true }),
}, (table) => [
  uniqueIndex('tasks_one_pending_per_deal').on(table.dealId).where(sql`${table.status} = 'pending'`),
  index('tasks_status_due_date_idx').on(table.status, table.dueDate),
  check('tasks_completion_consistent', sql`(${table.status} = 'completed') = (${table.completedAt} IS NOT NULL)`),
]);

export const activities = pgTable('activities', {
  id: uuid('id').primaryKey().defaultRandom(),
  dealId: uuid('deal_id').notNull().references(() => deals.id),
  userId: uuid('user_id').notNull().references(() => users.id),
  type: activityType('type').notNull(),
  description: text('description').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('activities_deal_created_idx').on(table.dealId, table.createdAt)]);
