import mongoose from 'mongoose';

const { Schema } = mongoose;

export const JOB_TYPES = ['full-time', 'part-time', 'contract', 'internship'];
export const APPLICATION_STATUSES = ['applied', 'reviewing', 'interview', 'offer', 'rejected'];

const userSchema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 60 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true },
  role: { type: String, enum: ['seeker', 'employer'], required: true },
  company: { type: String, trim: true, maxlength: 100 },
  savedJobs: [{ type: Schema.Types.ObjectId, ref: 'Job' }],
}, { timestamps: true });

userSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.passwordHash;
    delete ret.__v;
    return ret;
  },
});

const jobSchema = new Schema({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  company: { type: String, required: true, trim: true, maxlength: 100 },
  location: { type: String, required: true, trim: true, maxlength: 100 },
  type: { type: String, enum: JOB_TYPES, required: true },
  remote: { type: Boolean, default: false },
  salaryMin: { type: Number, min: 0 },
  salaryMax: { type: Number, min: 0 },
  currency: { type: String, default: 'USD', maxlength: 3 },
  description: { type: String, required: true, maxlength: 10000 },
  skills: [{ type: String, lowercase: true, trim: true, maxlength: 30 }],
  active: { type: Boolean, default: true },
  postedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
}, { timestamps: true });

jobSchema.index({ createdAt: -1 });
jobSchema.index({ active: 1, type: 1, remote: 1 });

const applicationSchema = new Schema({
  job: { type: Schema.Types.ObjectId, ref: 'Job', required: true, index: true },
  applicant: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  coverLetter: { type: String, maxlength: 3000, default: '' },
  status: { type: String, enum: APPLICATION_STATUSES, default: 'applied' },
}, { timestamps: true });

// A person can apply to a job only once.
applicationSchema.index({ job: 1, applicant: 1 }, { unique: true });

export const User = mongoose.model('User', userSchema);
export const Job = mongoose.model('Job', jobSchema);
export const Application = mongoose.model('Application', applicationSchema);
