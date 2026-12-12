const mongoose = require('mongoose');

const VISIT_STATUSES = ['pending', 'inside', 'exited', 'rejected'];

// One audit entry per state change. Embedded in the visit so the status
// and its history are always written together in a single atomic update.
const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true }, // register | approve | reject | exit
    fromStatus: { type: String, enum: [...VISIT_STATUSES, null], default: null },
    toStatus: { type: String, enum: VISIT_STATUSES, required: true },
    actor: { type: String, required: true }, // officer username, or "visitor"
    timestamp: { type: Date, default: Date.now },
    note: { type: String, trim: true, maxlength: 200 },
  },
  { _id: false }
);

const visitSchema = new mongoose.Schema(
  {
    routeId: { type: mongoose.Schema.Types.ObjectId, ref: 'Route', required: true },
    leaderName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    vehicleNumber: { type: String, trim: true, uppercase: true },
    groupSize: {
      type: Number,
      required: true,
      min: 1,
      validate: { validator: Number.isInteger, message: 'groupSize must be an integer' },
    },
    // Opaque, random code given to the visitor. Unique index = no two visits share a code.
    passCode: { type: String, required: true, unique: true },
    status: { type: String, enum: VISIT_STATUSES, default: 'pending' },
    history: { type: [historySchema], default: [] },
  },
  { timestamps: true }
);

// Serves the dashboard list: filter by status, newest first.
visitSchema.index({ status: 1, createdAt: -1 });

const Visit = mongoose.model('Visit', visitSchema);

module.exports = Visit;
module.exports.VISIT_STATUSES = VISIT_STATUSES;
