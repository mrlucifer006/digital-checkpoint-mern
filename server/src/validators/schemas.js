// All request schemas in one place. Strict objects reject unknown keys,
// so a client can't sneak in fields such as "status" or "passCode".
const { z } = require('zod');
const { VISIT_STATUSES } = require('../models/Visit');

const objectId = z.string().regex(/^[a-f\d]{24}$/i, { error: 'must be a valid id' });

const loginBody = z.strictObject({
  username: z.string().trim().min(1, { error: 'username is required' }).max(50),
  password: z.string().min(1, { error: 'password is required' }).max(100),
});

const registerVisitBody = z.strictObject({
  routeId: objectId,
  leaderName: z
    .string()
    .trim()
    .min(2, { error: 'leaderName must be at least 2 characters' })
    .max(80),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9][0-9 -]{6,18}$/, {
      error: 'phone must be 7-19 digits, optionally starting with +',
    }),
  vehicleNumber: z.string().trim().max(20).optional(),
  // Must be a real JSON integer: 0, -1, 2.5 and "4" are all rejected.
  groupSize: z
    .number({ error: 'groupSize must be a number' })
    .int({ error: 'groupSize must be a whole number' })
    .min(1, { error: 'groupSize must be at least 1' })
    .max(50, { error: 'groupSize cannot exceed 50' }),
});

const lookupBody = z.strictObject({
  // Normalize what the officer typed: trim and uppercase.
  passCode: z.string().trim().toUpperCase().min(1, { error: 'passCode is required' }).max(32),
});

const listVisitsQuery = z.object({
  status: z.enum(VISIT_STATUSES).optional(),
});

const visitIdParams = z.object({ id: objectId });

const transitionBody = z.strictObject({
  action: z.enum(['approve', 'reject', 'exit'], {
    error: 'action must be approve, reject or exit',
  }),
  note: z.string().trim().max(200).optional(),
});

module.exports = {
  loginBody,
  registerVisitBody,
  lookupBody,
  listVisitsQuery,
  visitIdParams,
  transitionBody,
};
