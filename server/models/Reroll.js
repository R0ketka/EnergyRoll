import mongoose from 'mongoose';

// Рерол: кто выпал, но был перекручен, и почему
export const REROLL_REASONS = ['no_answer', 'rules', 'suspicious', 'cooldown', 'custom'];

const rerollSchema = new mongoose.Schema({
  streamer:  { type: String, required: true, index: true, lowercase: true },
  name:      { type: String, required: true },          
  login:     { type: String, default: '' },             
  reason:    { type: String, required: true, enum: REROLL_REASONS },
  comment:   { type: String, default: '', maxlength: 120 },   // текст своей причины
  createdAt: { type: Date, default: Date.now }
}, { versionKey: false });

export default mongoose.model('Reroll', rerollSchema);
