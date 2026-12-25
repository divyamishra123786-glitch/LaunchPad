const dotenv = require('dotenv');
dotenv.config();

const { connectDB, disconnectDB } = require('../src/db');
const User = require('../src/models/User');
const { Application } = require('../src/models/Application');

const DEMO_USER = {
  name: 'Alex Rivera (Demo)',
  email: 'demo@launchpad.dev',
  password: 'LaunchPad2026!',
};

function daysFromNow(days) {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

function buildSeedApplications(userId) {
  const companies = [
    { company: 'Stripe', role: 'Software Engineer Intern', jobType: 'internship', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$60/hr', tags: ['fintech', 'backend', 'summer'] },
    { company: 'Vercel', role: 'Full Stack Engineer', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$155k', tags: ['nextjs', 'cloud', 'remote'] },
    { company: 'Datadog', role: 'Backend Systems Intern', jobType: 'internship', workMode: 'onsite', location: 'New York, NY', compensation: '$55/hr', tags: ['observability', 'go', 'distributed'] },
    { company: 'Linear', role: 'Product Engineer', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$165k', tags: ['product', 'typescript', 'ui'] },
    { company: 'Cloudflare', role: 'Systems Engineer Intern', jobType: 'internship', workMode: 'hybrid', location: 'Austin, TX', compensation: '$52/hr', tags: ['networking', 'rust', 'edge'] },
    { company: 'Figma', role: 'Software Engineer, New Grad', jobType: 'full-time', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$160k', tags: ['graphics', 'webassembly', 'new-grad'] },
    { company: 'Notion', role: 'Backend Engineer Intern', jobType: 'internship', workMode: 'onsite', location: 'San Francisco, CA', compensation: '$58/hr', tags: ['productivity', 'postgres', 'backend'] },
    { company: 'Supabase', role: 'Developer Advocate Intern', jobType: 'internship', workMode: 'remote', location: 'Remote', compensation: '$45/hr', tags: ['postgres', 'devtools', 'remote'] },
    { company: 'Ramp', role: 'Software Engineer Intern', jobType: 'internship', workMode: 'onsite', location: 'New York, NY', compensation: '$65/hr', tags: ['fintech', 'python', 'fast-paced'] },
    { company: 'Atlassian', role: 'Associate Software Engineer', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$140k', tags: ['java', 'saas', 'new-grad'] },
    { company: 'MongoDB', role: 'Cloud Database Intern', jobType: 'internship', workMode: 'hybrid', location: 'New York, NY', compensation: '$54/hr', tags: ['database', 'c++', 'cloud'] },
    { company: 'Airbnb', role: 'Frontend Engineer Intern', jobType: 'internship', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$57/hr', tags: ['react', 'design-systems'] },
    { company: 'Coinbase', role: 'Backend Engineer, New Grad', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$158k', tags: ['crypto', 'go', 'fintech'] },
    { company: 'Retool', role: 'Full Stack Intern', jobType: 'internship', workMode: 'onsite', location: 'San Francisco, CA', compensation: '$56/hr', tags: ['devtools', 'react', 'node'] },
    { company: 'Plaid', role: 'Software Engineer Intern', jobType: 'internship', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$60/hr', tags: ['fintech', 'api', 'backend'] },
    { company: 'HashiCorp', role: 'Infrastructure Engineer', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$150k', tags: ['terraform', 'go', 'infra'] },
    { company: 'Twilio', role: 'Platform Engineer Intern', jobType: 'internship', workMode: 'remote', location: 'Remote', compensation: '$48/hr', tags: ['api', 'messaging', 'cloud'] },
    { company: 'Discord', role: 'Core Infrastructure Intern', jobType: 'internship', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$59/hr', tags: ['rust', 'realtime', 'elixir'] },
    { company: 'Postman', role: 'API Platform Intern', jobType: 'internship', workMode: 'remote', location: 'Remote', compensation: '$46/hr', tags: ['devtools', 'node', 'api'] },
    { company: 'Sentry', role: 'Software Engineer Intern', jobType: 'internship', workMode: 'hybrid', location: 'San Francisco, CA', compensation: '$54/hr', tags: ['python', 'observability', 'devtools'] },
    { company: 'Shopify', role: 'Backend Developer Intern', jobType: 'internship', workMode: 'remote', location: 'Remote', compensation: '$47/hr', tags: ['ruby', 'ecommerce', 'remote'] },
    { company: 'GitLab', role: 'Backend Engineer, Junior', jobType: 'full-time', workMode: 'remote', location: 'Remote', compensation: '$132k', tags: ['devtools', 'ruby', 'remote'] },
    { company: 'Palantir', role: 'Forward Deployed SWE', jobType: 'full-time', workMode: 'onsite', location: 'Washington, DC', compensation: '$155k', tags: ['data', 'java', 'onsite'] },
    { company: 'Rippling', role: 'Product Engineering Intern', jobType: 'internship', workMode: 'onsite', location: 'San Francisco, CA', compensation: '$62/hr', tags: ['saas', 'python', 'react'] },
    { company: 'PlanetScale', role: 'Database Engineer Contract', jobType: 'contract', workMode: 'remote', location: 'Remote', compensation: '$70/hr', tags: ['mysql', 'vitess', 'database'] },
  ];

  const statuses = [
    'offer',
    'interview',
    'interview',
    'oa',
    'oa',
    'applied',
    'applied',
    'applied',
    'wishlist',
    'wishlist',
    'rejected',
    'withdrawn',
    'offer',
    'interview',
    'oa',
    'applied',
    'wishlist',
    'interview',
    'oa',
    'applied',
    'rejected',
    'applied',
    'wishlist',
    'oa',
    'applied',
  ];

  const priorities = ['high', 'medium', 'low'];

  return companies.map((item, idx) => {
    const status = statuses[idx % statuses.length];
    const priority = priorities[idx % priorities.length];
    const createdDaysAgo = (idx % 7) * 5 + 2;
    const createdAt = daysFromNow(-createdDaysAgo);

    const stageHistory = [{ status: 'wishlist', at: createdAt, note: 'Added to tracker' }];
    let appliedAt;

    if (['applied', 'oa', 'interview', 'offer', 'rejected', 'withdrawn'].includes(status)) {
      appliedAt = daysFromNow(-(createdDaysAgo - 1));
      stageHistory.push({ status: 'applied', at: appliedAt, note: 'Submitted application online' });
    }
    if (['oa', 'interview', 'offer', 'rejected'].includes(status) && idx % 2 === 0) {
      stageHistory.push({
        status: 'oa',
        at: daysFromNow(-(createdDaysAgo - 3)),
        note: 'Completed online assessment',
      });
    }
    if (['interview', 'offer'].includes(status)) {
      stageHistory.push({
        status: 'interview',
        at: daysFromNow(-(createdDaysAgo - 6)),
        note: 'Technical phone screen + system design',
      });
    }
    if (status === 'offer') {
      stageHistory.push({
        status: 'offer',
        at: daysFromNow(-1),
        note: 'Received verbal offer',
      });
    } else if (status === 'rejected') {
      stageHistory.push({
        status: 'rejected',
        at: daysFromNow(-2),
        note: 'Role filled',
      });
    } else if (status === 'withdrawn') {
      stageHistory.push({
        status: 'withdrawn',
        at: daysFromNow(-2),
        note: 'Accepted another opportunity',
      });
    }

    const contacts =
      idx % 3 === 0
        ? [
            {
              name: `Jordan Lee (${item.company})`,
              role: 'Technical Recruiter',
              email: `recruiting@${item.company.toLowerCase()}.example.com`,
              note: 'Met at campus career fair',
              lastContactedAt: daysFromNow(-4),
            },
          ]
        : [];

    return {
      userId,
      ...item,
      source: idx % 2 === 0 ? 'LinkedIn' : 'Company Careers',
      link: `https://careers.${item.company.toLowerCase()}.example.com/jobs/${1000 + idx}`,
      status,
      priority,
      deadline: idx % 4 === 0 ? daysFromNow((idx % 12) + 1) : undefined,
      appliedAt,
      nextFollowUpAt:
        idx % 5 === 0
          ? daysFromNow(-2) // overdue follow-up
          : idx % 5 === 1
            ? daysFromNow(5) // upcoming follow-up
            : undefined,
      resumeVersion: idx % 2 === 0 ? 'resume-swe-v3.pdf' : 'resume-backend-v2.pdf',
      notes: `Prepared tailored cover letter and reviewed ${item.company} engineering blog.`,
      contacts,
      stageHistory,
      createdAt,
      updatedAt: new Date(),
    };
  });
}

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run seed script when NODE_ENV=production.');
    process.exit(1);
  }

  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    console.error('Configuration error: MONGODB_URI is required to run seed.');
    process.exit(1);
  }

  try {
    await connectDB(mongoUri);

    let user = await User.findOne({ email: DEMO_USER.email });
    if (user) {
      await Application.deleteMany({ userId: user._id });
      await User.deleteOne({ _id: user._id });
    }

    const passwordHash = await User.hashPassword(DEMO_USER.password);
    user = await User.create({
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      passwordHash,
    });

    const apps = buildSeedApplications(user._id);
    await Application.insertMany(apps);

    console.log(`Seeded ${apps.length} applications for demo user.`);
    console.log('Demo Login:');
    console.log(`  Email:    ${DEMO_USER.email}`);
    console.log(`  Password: ${DEMO_USER.password}`);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

if (require.main === module) {
  seed();
}

module.exports = { seed };
