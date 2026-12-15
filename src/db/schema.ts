import { relations } from 'drizzle-orm';
import {
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import type { MilestoneItem } from '../types/operations.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teamMembers = pgTable('team_members', {
  id: text('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull(),
  initials: text('initials').notNull(),
  email: text('email').notNull().default(''),
  badgeColor: text('badge_color').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const projects = pgTable(
  'projects',
  {
    recordId: serial('record_id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    projectCode: text('project_code').notNull(),
    name: text('name').notNull(),
    clientName: text('client_name').notNull(),
    companyName: text('company_name').notNull().default(''),
    clientPhone: text('client_phone').notNull().default(''),
    clientEmail: text('client_email').notNull().default(''),
    eventType: text('event_type').notNull(),
    city: text('city').notNull().default(''),
    venue: text('venue').notNull().default(''),
    travelNotes: text('travel_notes').notNull().default(''),
    startDate: text('start_date').notNull(),
    endDate: text('end_date').notNull(),
    stage: text('stage').notNull(),
    milestones: jsonb('milestones').$type<MilestoneItem[]>().notNull(),
    assignedMembers: jsonb('assigned_members').$type<string[]>().notNull(),
    leadOwner: text('lead_owner').notNull().default(''),
    totalAmount: doublePrecision('total_amount').notNull().default(0),
    advanceReceived: doublePrecision('advance_received').notNull().default(0),
    estimatedCost: doublePrecision('estimated_cost').notNull().default(0),
    actualCost: doublePrecision('actual_cost').notNull().default(0),
    paymentDueDate: text('payment_due_date').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('projects_user_code_idx').on(table.userId, table.projectCode),
  ],
);

export const workspaceSettings = pgTable('workspace_settings', {
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .primaryKey(),
  customEventTypes: jsonb('custom_event_types').$type<string[]>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  teamMembers: many(teamMembers),
}));

export const projectsRelations = relations(projects, ({ one }) => ({
  owner: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
}));

export const teamMembersRelations = relations(teamMembers, ({ one }) => ({
  owner: one(users, {
    fields: [teamMembers.userId],
    references: [users.id],
  }),
}));
