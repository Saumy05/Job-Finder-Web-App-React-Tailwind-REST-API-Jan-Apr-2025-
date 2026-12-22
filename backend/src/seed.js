// Fill a development database with demo data:  npm run seed   (add --reset to wipe it first)
// Refuses to run in production. All companies, people and listings are fictional.
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { config } from './config.js';
import { Application, Job, User } from './models.js';

if (config.isProd) {
  console.error('Refusing to seed a production database.');
  process.exit(1);
}

export const DEMO_PASSWORD = 'demo-password-123';

const jobs = (employer, company, list) => list.map((j) => ({ company, postedBy: employer._id, currency: 'USD', ...j }));

await mongoose.connect(config.mongoUri);
if (process.argv.includes('--reset')) {
  await Promise.all([User.deleteMany({}), Job.deleteMany({}), Application.deleteMany({})]);
  console.log('Existing data removed.');
} else if (await Job.estimatedDocumentCount()) {
  console.log('The database already has jobs. Use "npm run seed -- --reset" to start over.');
  await mongoose.disconnect();
  process.exit(0);
}

const passwordHash = await bcrypt.hash(DEMO_PASSWORD, config.bcryptRounds);
const [northwind, lumen, seeker] = await User.create([
  { name: 'Nora Whitfield', email: 'employer@demo.test', passwordHash, role: 'employer', company: 'Northwind Systems' },
  { name: 'Leo Marsh', email: 'employer2@demo.test', passwordHash, role: 'employer', company: 'Lumen Studio' },
  { name: 'Sam Rivera', email: 'seeker@demo.test', passwordHash, role: 'seeker' },
]);

const created = await Job.create([
  ...jobs(northwind, 'Northwind Systems', [
    { title: 'Senior Backend Engineer', location: 'Berlin, Germany', type: 'full-time', remote: false, salaryMin: 85000, salaryMax: 115000,
      skills: ['node.js', 'mongodb', 'docker'], description: 'Design and run the APIs behind our logistics platform. You will own services end to end, from schema design to on-call.' },
    { title: 'Full-Stack Developer (MERN)', location: 'Remote', type: 'full-time', remote: true, salaryMin: 60000, salaryMax: 90000,
      skills: ['react', 'node.js', 'express', 'mongodb'], description: 'Build customer-facing features across React and Express. We value small pull requests, tests and clear writing.' },
    { title: 'DevOps Engineer', location: 'Austin, USA', type: 'full-time', remote: false, salaryMin: 95000, salaryMax: 130000,
      skills: ['linux', 'docker', 'aws', 'terraform'], description: 'Own our CI/CD, observability and cloud costs. Make deploys boring and rollbacks instant.' },
    { title: 'Backend Intern', location: 'Pune, India', type: 'internship', remote: false, salaryMin: 4000, salaryMax: 6000,
      skills: ['node.js', 'git'], description: 'Six months working alongside the platform team on real tickets, with a mentor and a graduation project.' },
  ]),
  ...jobs(northwind, 'Northwind Systems', [
    { title: 'QA Automation Engineer', location: 'Remote', type: 'contract', remote: true, salaryMin: 50000, salaryMax: 70000,
      skills: ['javascript', 'playwright'], description: 'Grow our end-to-end test suite and help developers write testable code. Six-month contract with extension likely.' },
  ]),
  ...jobs(lumen, 'Lumen Studio', [
    { title: 'Frontend Developer (React + Tailwind)', location: 'Remote', type: 'full-time', remote: true, salaryMin: 55000, salaryMax: 80000,
      skills: ['react', 'tailwind', 'javascript'], description: 'Turn designs into fast, accessible interfaces. You will work directly with designers in a small studio team.' },
    { title: 'Product Designer', location: 'Lisbon, Portugal', type: 'full-time', remote: false, salaryMin: 45000, salaryMax: 65000,
      skills: ['figma', 'user research'], description: 'Lead design for two products from discovery to launch. Portfolio required, with at least one shipped case study.' },
    { title: 'Data Analyst', location: 'Pune, India', type: 'part-time', remote: false, salaryMin: 15000, salaryMax: 25000,
      skills: ['python', 'sql', 'pandas'], description: 'Twenty hours a week turning product usage data into decisions. Strong SQL and clear communication matter most.' },
    { title: 'Mobile Developer (Flutter)', location: 'Remote', type: 'contract', remote: true, salaryMin: 60000, salaryMax: 85000,
      skills: ['flutter', 'dart', 'firebase'], description: 'Ship a cross-platform app for a wellness client over a nine-month engagement, with design handed over in Figma.' },
    { title: 'Technical Writer', location: 'Remote', type: 'part-time', remote: true, salaryMin: 20000, salaryMax: 30000,
      skills: ['documentation', 'markdown'], description: 'Write API docs, tutorials and release notes for developer tools. Sample writing required with your application.' },
  ]),
]);

await Application.create({ job: created[1]._id, applicant: seeker._id, coverLetter: 'I have built several MERN apps and would love to join the team.', status: 'reviewing' });
await User.updateOne({ _id: seeker._id }, { $addToSet: { savedJobs: [created[5]._id, created[0]._id] } });

console.log(`Seeded ${created.length} jobs and 3 users. Sign in with password "${DEMO_PASSWORD}":`);
console.log('  employer@demo.test   employer (Northwind Systems)');
console.log('  employer2@demo.test  employer (Lumen Studio)');
console.log('  seeker@demo.test     job seeker (has 1 application and 2 saved jobs)');
await mongoose.disconnect();
