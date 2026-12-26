const dotenv = require('dotenv');
dotenv.config();

const { connectDB, disconnectDB } = require('../src/db');
const User = require('../src/models/User');
const { Application } = require('../src/models/Application');
const { Problem, normalizeTitle } = require('../src/models/Problem');
const { todayUtcDateString, addDays } = require('../src/utils/dateStrings');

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

function buildSeedProblems(userId) {
  const today = todayUtcDateString();
  const baseProblems = [
    { title: 'Two Sum', platform: 'leetcode', difficulty: 'easy', topics: ['array', 'hashmap'], timeSpentMin: 12, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Valid Parentheses', platform: 'leetcode', difficulty: 'easy', topics: ['stack', 'string'], timeSpentMin: 15, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Merge Two Sorted Lists', platform: 'leetcode', difficulty: 'easy', topics: ['linked-list', 'recursion'], timeSpentMin: 14, outcome: 'solved', timeComplexity: 'O(n+m)', spaceComplexity: 'O(1)' },
    { title: 'Best Time to Buy and Sell Stock', platform: 'leetcode', difficulty: 'easy', topics: ['array', 'greedy'], timeSpentMin: 10, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Maximum Subarray', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'dp'], timeSpentMin: 22, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: '3Sum', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'two-pointers'], timeSpentMin: 35, outcome: 'solved-with-help', timeComplexity: 'O(n^2)', spaceComplexity: 'O(1)' },
    { title: 'Container With Most Water', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'two-pointers'], timeSpentMin: 20, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Longest Substring Without Repeating Characters', platform: 'leetcode', difficulty: 'medium', topics: ['string', 'sliding-window', 'hashmap'], timeSpentMin: 28, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(min(n,m))' },
    { title: 'Group Anagrams', platform: 'leetcode', difficulty: 'medium', topics: ['string', 'hashmap'], timeSpentMin: 18, outcome: 'solved', timeComplexity: 'O(nk)', spaceComplexity: 'O(nk)' },
    { title: 'Top K Frequent Elements', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'heap', 'hashmap'], timeSpentMin: 25, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Product of Array Except Self', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'prefix-sum'], timeSpentMin: 24, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Search in Rotated Sorted Array', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'binary-search'], timeSpentMin: 32, outcome: 'solved-with-help', timeComplexity: 'O(log n)', spaceComplexity: 'O(1)' },
    { title: 'Find Minimum in Rotated Sorted Array', platform: 'leetcode', difficulty: 'medium', topics: ['array', 'binary-search'], timeSpentMin: 21, outcome: 'solved', timeComplexity: 'O(log n)', spaceComplexity: 'O(1)' },
    { title: 'Koko Eating Bananas', platform: 'leetcode', difficulty: 'medium', topics: ['binary-search'], timeSpentMin: 27, outcome: 'solved', timeComplexity: 'O(n log m)', spaceComplexity: 'O(1)' },
    { title: 'Clone Graph', platform: 'leetcode', difficulty: 'medium', topics: ['graph', 'bfs', 'dfs'], timeSpentMin: 30, outcome: 'solved', timeComplexity: 'O(V+E)', spaceComplexity: 'O(V)' },
    { title: 'Course Schedule', platform: 'leetcode', difficulty: 'medium', topics: ['graph', 'topological-sort'], timeSpentMin: 38, outcome: 'solved-with-help', timeComplexity: 'O(V+E)', spaceComplexity: 'O(V+E)' },
    { title: 'Number of Islands', platform: 'leetcode', difficulty: 'medium', topics: ['graph', 'dfs', 'bfs'], timeSpentMin: 22, outcome: 'solved', timeComplexity: 'O(mn)', spaceComplexity: 'O(mn)' },
    { title: 'Rotting Oranges', platform: 'leetcode', difficulty: 'medium', topics: ['graph', 'bfs'], timeSpentMin: 26, outcome: 'solved', timeComplexity: 'O(mn)', spaceComplexity: 'O(mn)' },
    { title: 'Lowest Common Ancestor of a Binary Tree', platform: 'leetcode', difficulty: 'medium', topics: ['tree', 'dfs'], timeSpentMin: 29, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(h)' },
    { title: 'Binary Tree Level Order Traversal', platform: 'leetcode', difficulty: 'medium', topics: ['tree', 'bfs'], timeSpentMin: 16, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Validate Binary Search Tree', platform: 'leetcode', difficulty: 'medium', topics: ['tree', 'dfs'], timeSpentMin: 24, outcome: 'solved-with-help', timeComplexity: 'O(n)', spaceComplexity: 'O(h)' },
    { title: 'Kth Smallest Element in a BST', platform: 'leetcode', difficulty: 'medium', topics: ['tree', 'dfs'], timeSpentMin: 19, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(h)' },
    { title: 'Coin Change', platform: 'leetcode', difficulty: 'medium', topics: ['dp'], timeSpentMin: 34, outcome: 'solved-with-help', timeComplexity: 'O(n*amount)', spaceComplexity: 'O(amount)' },
    { title: 'House Robber', platform: 'leetcode', difficulty: 'medium', topics: ['dp'], timeSpentMin: 18, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Longest Increasing Subsequence', platform: 'leetcode', difficulty: 'medium', topics: ['dp', 'binary-search'], timeSpentMin: 40, outcome: 'solved-with-help', timeComplexity: 'O(n log n)', spaceComplexity: 'O(n)' },
    { title: 'Edit Distance', platform: 'leetcode', difficulty: 'hard', topics: ['dp', 'string'], timeSpentMin: 48, outcome: 'attempted', timeComplexity: 'O(mn)', spaceComplexity: 'O(mn)' },
    { title: 'Merge k Sorted Lists', platform: 'leetcode', difficulty: 'hard', topics: ['linked-list', 'heap'], timeSpentMin: 42, outcome: 'solved-with-help', timeComplexity: 'O(n log k)', spaceComplexity: 'O(k)' },
    { title: 'Trapping Rain Water', platform: 'leetcode', difficulty: 'hard', topics: ['array', 'two-pointers', 'stack'], timeSpentMin: 45, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Word Ladder', platform: 'leetcode', difficulty: 'hard', topics: ['graph', 'bfs', 'string'], timeSpentMin: 55, outcome: 'attempted', timeComplexity: 'O(m^2 * n)', spaceComplexity: 'O(m * n)' },
    { title: 'Median of Two Sorted Arrays', platform: 'leetcode', difficulty: 'hard', topics: ['array', 'binary-search'], timeSpentMin: 60, outcome: 'attempted', timeComplexity: 'O(log(min(m,n)))', spaceComplexity: 'O(1)' },
    { title: 'Topological Sort (Kahn)', platform: 'gfg', difficulty: 'medium', topics: ['graph', 'topological-sort'], timeSpentMin: 25, outcome: 'solved', timeComplexity: 'O(V+E)', spaceComplexity: 'O(V)' },
    { title: 'Dijkstra Shortest Path', platform: 'gfg', difficulty: 'medium', topics: ['graph', 'heap'], timeSpentMin: 35, outcome: 'solved', timeComplexity: 'O(E log V)', spaceComplexity: 'O(V)' },
    { title: 'Fractional Knapsack', platform: 'gfg', difficulty: 'medium', topics: ['greedy'], timeSpentMin: 20, outcome: 'solved', timeComplexity: 'O(n log n)', spaceComplexity: 'O(1)' },
    { title: '0-1 Knapsack', platform: 'gfg', difficulty: 'medium', topics: ['dp'], timeSpentMin: 33, outcome: 'solved-with-help', timeComplexity: 'O(nW)', spaceComplexity: 'O(W)' },
    { title: 'Watermelon', platform: 'codeforces', difficulty: 'easy', topics: ['math'], timeSpentMin: 5, outcome: 'solved', timeComplexity: 'O(1)', spaceComplexity: 'O(1)' },
    { title: 'Way Too Long Words', platform: 'codeforces', difficulty: 'easy', topics: ['string'], timeSpentMin: 8, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(1)' },
    { title: 'Boredom', platform: 'codeforces', difficulty: 'medium', topics: ['dp'], timeSpentMin: 40, outcome: 'solved-with-help', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Balanced Brackets', platform: 'hackerrank', difficulty: 'easy', topics: ['stack'], timeSpentMin: 12, outcome: 'solved', timeComplexity: 'O(n)', spaceComplexity: 'O(n)' },
    { title: 'Roads and Libraries', platform: 'hackerrank', difficulty: 'medium', topics: ['graph', 'dfs'], timeSpentMin: 38, outcome: 'solved', timeComplexity: 'O(V+E)', spaceComplexity: 'O(V)' },
    { title: 'LRU Cache', platform: 'leetcode', difficulty: 'medium', topics: ['design', 'hashmap', 'linked-list'], timeSpentMin: 44, outcome: 'solved-with-help', timeComplexity: 'O(1)', spaceComplexity: 'O(capacity)' },
  ];

  return baseProblems.map((p, idx) => {
    const solvedOffset = -((idx * 2) % 45);
    const solvedOn = addDays(today, solvedOffset);
    const isDue = idx % 4 === 0;
    const isOverdue = idx % 6 === 0;
    const nextReviewOn = isOverdue
      ? addDays(today, -2)
      : isDue
        ? today
        : addDays(today, (idx % 10) + 1);

    const step = idx % 4;
    const lapses = p.outcome === 'solved-with-help' || p.outcome === 'attempted' ? 1 : 0;
    const reviewHistory =
      idx % 2 === 0
        ? [
            {
              on: addDays(solvedOn, 1),
              grade: lapses > 0 ? 'again' : 'good',
              stepBefore: 0,
              stepAfter: lapses > 0 ? 0 : 1,
            },
          ]
        : [];

    return {
      userId,
      title: p.title,
      normalizedTitle: normalizeTitle(p.title),
      platform: p.platform,
      difficulty: p.difficulty,
      topics: p.topics,
      solvedOn,
      timeSpentMin: p.timeSpentMin,
      attempts: p.outcome === 'solved' ? 1 : 2,
      outcome: p.outcome,
      approach: `Key pattern for ${p.title}: ${p.topics.join(', ')}.`,
      timeComplexity: p.timeComplexity,
      spaceComplexity: p.spaceComplexity,
      notes: `Reviewed ${p.title} (${p.difficulty}) on ${p.platform}.`,
      review: {
        step,
        nextReviewOn,
        lapses,
        lastReviewedOn: reviewHistory.length > 0 ? reviewHistory[0].on : undefined,
      },
      reviewHistory,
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
      await Promise.all([
        Application.deleteMany({ userId: user._id }),
        Problem.deleteMany({ userId: user._id }),
      ]);
      await User.deleteOne({ _id: user._id });
    }

    const passwordHash = await User.hashPassword(DEMO_USER.password);
    user = await User.create({
      name: DEMO_USER.name,
      email: DEMO_USER.email,
      passwordHash,
      goals: {
        weeklyApplications: 5,
        weeklyProblems: 10,
      },
    });

    const apps = buildSeedApplications(user._id);
    const problems = buildSeedProblems(user._id);
    await Promise.all([
      Application.insertMany(apps),
      Problem.insertMany(problems),
    ]);

    console.log(`Seeded ${apps.length} applications and ${problems.length} DSA problems for demo user.`);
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
