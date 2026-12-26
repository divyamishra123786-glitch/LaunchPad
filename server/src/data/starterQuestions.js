/**
 * Original starter interview question prompts (prompts only; students write their own answers).
 * 8 questions per category across 11 categories = 88 total.
 */
const STARTER_QUESTIONS = [
  // DSA (8)
  { starterId: 'dsa-01', category: 'dsa', difficulty: 'easy', tags: ['arrays', 'hashing'], text: 'When would you choose a hash map over sorting an array, and what trade-offs do you accept?' },
  { starterId: 'dsa-02', category: 'dsa', difficulty: 'medium', tags: ['sliding-window'], text: 'How do you decide whether a subarray problem can be solved with a sliding window instead of prefix sums?' },
  { starterId: 'dsa-03', category: 'dsa', difficulty: 'medium', tags: ['trees', 'recursion'], text: 'Explain the difference between preorder, inorder, and postorder traversals and give one practical use for each.' },
  { starterId: 'dsa-04', category: 'dsa', difficulty: 'medium', tags: ['graphs', 'bfs'], text: 'Why does BFS guarantee the shortest path in an unweighted graph while DFS does not?' },
  { starterId: 'dsa-05', category: 'dsa', difficulty: 'hard', tags: ['dp'], text: 'How do you tell whether a problem has overlapping subproblems and optimal substructure suitable for dynamic programming?' },
  { starterId: 'dsa-06', category: 'dsa', difficulty: 'medium', tags: ['heaps'], text: 'Why is building a binary heap from an unsorted array O(n) rather than O(n log n)?' },
  { starterId: 'dsa-07', category: 'dsa', difficulty: 'easy', tags: ['binary-search'], text: 'What loop invariant keeps a binary search free from infinite loops and off-by-one bugs?' },
  { starterId: 'dsa-08', category: 'dsa', difficulty: 'hard', tags: ['graphs', 'shortest-path'], text: 'Why does Dijkstra’s algorithm fail when edges have negative weights, and which algorithm replaces it?' },

  // OOP (8)
  { starterId: 'oop-01', category: 'oop', difficulty: 'easy', tags: ['pillars'], text: 'Contrast encapsulation and abstraction using a concrete class design example from a real app.' },
  { starterId: 'oop-02', category: 'oop', difficulty: 'easy', tags: ['inheritance'], text: 'Why do experienced engineers often prefer composition over deep inheritance hierarchies?' },
  { starterId: 'oop-03', category: 'oop', difficulty: 'medium', tags: ['polymorphism'], text: 'Explain the difference between compile-time overloading and runtime overriding with respect to dispatch.' },
  { starterId: 'oop-04', category: 'oop', difficulty: 'medium', tags: ['solid'], text: 'Walk through the Liskov Substitution Principle with an example where a naive subclass violates it.' },
  { starterId: 'oop-05', category: 'oop', difficulty: 'medium', tags: ['solid'], text: 'How does the Dependency Inversion Principle make unit testing easier in a backend service?' },
  { starterId: 'oop-06', category: 'oop', difficulty: 'easy', tags: ['interfaces'], text: 'When should you define an abstract base class instead of an interface?' },
  { starterId: 'oop-07', category: 'oop', difficulty: 'medium', tags: ['patterns'], text: 'Compare the Strategy and Factory patterns and describe a feature where each fits cleanly.' },
  { starterId: 'oop-08', category: 'oop', difficulty: 'hard', tags: ['memory'], text: 'How can careless object references or static caches lead to memory leaks in garbage-collected OOP languages?' },

  // DBMS (8)
  { starterId: 'dbms-01', category: 'dbms', difficulty: 'easy', tags: ['acid'], text: 'Explain each letter of ACID with a concrete banking or order-checkout failure that it prevents.' },
  { starterId: 'dbms-02', category: 'dbms', difficulty: 'medium', tags: ['indexing'], text: 'How does a B-tree index speed up range queries, and why can adding too many indexes hurt writes?' },
  { starterId: 'dbms-03', category: 'dbms', difficulty: 'medium', tags: ['normalization'], text: 'Contrast 2NF, 3NF, and BCNF, and give a valid reason to deliberately denormalize a table.' },
  { starterId: 'dbms-04', category: 'dbms', difficulty: 'hard', tags: ['transactions'], text: 'Describe dirty reads, non-repeatable reads, and phantom reads, and map each to the isolation level that prevents it.' },
  { starterId: 'dbms-05', category: 'dbms', difficulty: 'easy', tags: ['sql'], text: 'Explain the difference between INNER JOIN, LEFT JOIN, and a correlated subquery with a small table example.' },
  { starterId: 'dbms-06', category: 'dbms', difficulty: 'medium', tags: ['sql', 'performance'], text: 'What does EXPLAIN reveal when diagnosing a slow SQL query, and what signs indicate a full table scan?' },
  { starterId: 'dbms-07', category: 'dbms', difficulty: 'medium', tags: ['nosql'], text: 'When is a document database like MongoDB a better fit than a relational database, and when is it worse?' },
  { starterId: 'dbms-08', category: 'dbms', difficulty: 'hard', tags: ['scaling'], text: 'Compare horizontal sharding with read replicas in terms of write throughput, query routing, and operational risk.' },

  // OS (8)
  { starterId: 'os-01', category: 'os', difficulty: 'easy', tags: ['concurrency'], text: 'What resources are shared among threads of the same process, and what stays private to each thread?' },
  { starterId: 'os-02', category: 'os', difficulty: 'medium', tags: ['deadlock'], text: 'State the four Coffman conditions for deadlock and describe one practical way to break any one of them.' },
  { starterId: 'os-03', category: 'os', difficulty: 'medium', tags: ['scheduling'], text: 'Compare Round Robin, Shortest Job First, and Priority Scheduling in terms of fairness and starvation.' },
  { starterId: 'os-04', category: 'os', difficulty: 'medium', tags: ['memory'], text: 'Explain virtual memory, page tables, and the role of the TLB during an address translation.' },
  { starterId: 'os-05', category: 'os', difficulty: 'hard', tags: ['memory'], text: 'What causes thrashing in a virtual memory system, and how does the working-set model help mitigate it?' },
  { starterId: 'os-06', category: 'os', difficulty: 'easy', tags: ['sync'], text: 'Contrast a mutex with a counting semaphore and give one problem where each is appropriate.' },
  { starterId: 'os-07', category: 'os', difficulty: 'medium', tags: ['context-switch'], text: 'What happens during a context switch between processes, and why is it more expensive than switching user-level tasks?' },
  { starterId: 'os-08', category: 'os', difficulty: 'hard', tags: ['io'], text: 'Compare blocking I/O, non-blocking polling, and event-driven multiplexing (epoll/kqueue) for high-concurrency servers.' },

  // Networks (8)
  { starterId: 'net-01', category: 'networks', difficulty: 'easy', tags: ['tcp-udp'], text: 'When would you choose UDP over TCP, and how do applications compensate for dropped packets?' },
  { starterId: 'net-02', category: 'networks', difficulty: 'medium', tags: ['tcp'], text: 'Walk through the TCP three-way handshake and explain why a four-step teardown is used when closing.' },
  { starterId: 'net-03', category: 'networks', difficulty: 'medium', tags: ['http'], text: 'Trace every network step that happens from entering an HTTPS URL in a browser until the page renders.' },
  { starterId: 'net-04', category: 'networks', difficulty: 'easy', tags: ['dns'], text: 'Explain the difference between recursive and iterative DNS resolution and how TTL caching affects updates.' },
  { starterId: 'net-05', category: 'networks', difficulty: 'medium', tags: ['tls'], text: 'Why does TLS use asymmetric cryptography during the handshake and switch to symmetric encryption afterward?' },
  { starterId: 'net-06', category: 'networks', difficulty: 'medium', tags: ['http'], text: 'Compare HTTP/1.1, HTTP/2, and HTTP/3 focusing on head-of-line blocking and multiplexing.' },
  { starterId: 'net-07', category: 'networks', difficulty: 'easy', tags: ['rest'], text: 'What makes an HTTP method idempotent, and why does that matter when clients retry failed requests?' },
  { starterId: 'net-08', category: 'networks', difficulty: 'hard', tags: ['congestion'], text: 'Differentiate TCP flow control from congestion control, naming the mechanisms each uses.' },

  // System Design (8)
  { starterId: 'sd-01', category: 'system-design', difficulty: 'medium', tags: ['rate-limit'], text: 'Compare token bucket and sliding-window log rate limiters for a public API across memory and burst accuracy.' },
  { starterId: 'sd-02', category: 'system-design', difficulty: 'medium', tags: ['caching'], text: 'Explain cache-aside vs write-through caching and how you handle stale reads or cache stampedes.' },
  { starterId: 'sd-03', category: 'system-design', difficulty: 'hard', tags: ['url-shortener'], text: 'How would you design a URL shortener to generate collision-free short codes and serve heavy read traffic?' },
  { starterId: 'sd-04', category: 'system-design', difficulty: 'medium', tags: ['queues'], text: 'When should a service hand work off to a message queue instead of completing it synchronously in the request?' },
  { starterId: 'sd-05', category: 'system-design', difficulty: 'hard', tags: ['distributed'], text: 'Explain the CAP theorem using a concrete network partition scenario between two database replicas.' },
  { starterId: 'sd-06', category: 'system-design', difficulty: 'medium', tags: ['load-balancing'], text: 'Compare Layer 4 and Layer 7 load balancers and describe when you need sticky sessions or shared session state.' },
  { starterId: 'sd-07', category: 'system-design', difficulty: 'hard', tags: ['consistent-hashing'], text: 'Why does consistent hashing minimize key movement when cache nodes are added or removed?' },
  { starterId: 'sd-08', category: 'system-design', difficulty: 'medium', tags: ['observability'], text: 'What key metrics, structured logs, and alerts would you put in place before launching a new API endpoint?' },

  // Web (8)
  { starterId: 'web-01', category: 'web', difficulty: 'easy', tags: ['security', 'xss'], text: 'How does Cross-Site Scripting (XSS) happen, and what layered defenses reduce its impact?' },
  { starterId: 'web-02', category: 'web', difficulty: 'medium', tags: ['security', 'csrf'], text: 'Explain Cross-Site Request Forgery (CSRF) and compare SameSite cookies with custom request headers.' },
  { starterId: 'web-03', category: 'web', difficulty: 'easy', tags: ['cors'], text: 'What triggers a CORS preflight OPTIONS request, and why is CORS enforced by browsers rather than servers?' },
  { starterId: 'web-04', category: 'web', difficulty: 'medium', tags: ['auth'], text: 'Compare storing a session token in an httpOnly cookie versus localStorage across security and UX trade-offs.' },
  { starterId: 'web-05', category: 'web', difficulty: 'medium', tags: ['react'], text: 'Why should React state updates be immutable, and how does key placement affect reconciliation in lists?' },
  { starterId: 'web-06', category: 'web', difficulty: 'easy', tags: ['js'], text: 'Explain how the JavaScript event loop schedules macrotasks versus microtasks (such as Promise callbacks).' },
  { starterId: 'web-07', category: 'web', difficulty: 'medium', tags: ['accessibility'], text: 'What checks ensure a modal dialog is usable by keyboard-only and screen-reader users?' },
  { starterId: 'web-08', category: 'web', difficulty: 'hard', tags: ['performance'], text: 'How would you diagnose and reduce slow initial render and unnecessary re-renders in a single-page app?' },

  // Behavioral (8)
  { starterId: 'beh-01', category: 'behavioral', difficulty: 'easy', tags: ['conflict'], text: 'Tell me about a time you disagreed with a teammate’s technical approach. How did you reach a decision?' },
  { starterId: 'beh-02', category: 'behavioral', difficulty: 'medium', tags: ['failure'], text: 'Describe a mistake or missed deadline you owned. What changed in your process afterward?' },
  { starterId: 'beh-03', category: 'behavioral', difficulty: 'medium', tags: ['leadership'], text: 'Share an example where you stepped up to coordinate work without holding a formal title.' },
  { starterId: 'beh-04', category: 'behavioral', difficulty: 'easy', tags: ['deadline'], text: 'Tell me about a time you had to ship under tight time constraints. How did you decide what to cut?' },
  { starterId: 'beh-05', category: 'behavioral', difficulty: 'medium', tags: ['learning'], text: 'Describe a situation where you had to learn an unfamiliar tool or domain quickly to unblock a project.' },
  { starterId: 'beh-06', category: 'behavioral', difficulty: 'medium', tags: ['ownership'], text: 'Give an example of a problem outside your assigned scope that you spotted and fixed before it grew.' },
  { starterId: 'beh-07', category: 'behavioral', difficulty: 'easy', tags: ['communication'], text: 'Explain a time you translated a technical trade-off for a non-technical stakeholder.' },
  { starterId: 'beh-08', category: 'behavioral', difficulty: 'hard', tags: ['teamwork'], text: 'Tell me about helping a teammate who was stuck without simply taking over their task.' },

  // Project Deep-Dive (8)
  { starterId: 'proj-01', category: 'project', difficulty: 'easy', tags: ['architecture'], text: 'Walk through the architecture of your proudest project from user action to database write and back.' },
  { starterId: 'proj-02', category: 'project', difficulty: 'medium', tags: ['trade-offs'], text: 'What was the single hardest technical trade-off in your main project, and what alternative did you reject?' },
  { starterId: 'proj-03', category: 'project', difficulty: 'medium', tags: ['debugging'], text: 'Describe the trickiest bug you hit in a project, how you reproduced it, and how you verified the fix.' },
  { starterId: 'proj-04', category: 'project', difficulty: 'medium', tags: ['scaling'], text: 'If traffic on your main project grew 100x tomorrow, what would break first and how would you redesign it?' },
  { starterId: 'proj-05', category: 'project', difficulty: 'easy', tags: ['security'], text: 'How did you protect user data and authentication flows in your project, and what risks remain?' },
  { starterId: 'proj-06', category: 'project', difficulty: 'medium', tags: ['testing'], text: 'How did you test your project, and which real bug did your automated tests catch or miss?' },
  { starterId: 'proj-07', category: 'project', difficulty: 'hard', tags: ['iteration'], text: 'If you rebuilt your flagship project from scratch next week, what would you simplify or drop?' },
  { starterId: 'proj-08', category: 'project', difficulty: 'medium', tags: ['metrics'], text: 'How did you measure whether your project actually solved the user problem you set out to fix?' },

  // HR (8)
  { starterId: 'hr-01', category: 'hr', difficulty: 'easy', tags: ['intro'], text: 'Give a crisp 60-second overview of your background, what you enjoy building, and why you are applying now.' },
  { starterId: 'hr-02', category: 'hr', difficulty: 'easy', tags: ['motivation'], text: 'Why are you interested in this specific team or product rather than a generic software role?' },
  { starterId: 'hr-03', category: 'hr', difficulty: 'easy', tags: ['strengths'], text: 'What is one engineering strength peers rely on you for, and what evidence backs it up?' },
  { starterId: 'hr-04', category: 'hr', difficulty: 'medium', tags: ['growth'], text: 'What is a skill gap you are actively working on right now, and how are you practicing it?' },
  { starterId: 'hr-05', category: 'hr', difficulty: 'easy', tags: ['environment'], text: 'Describe the kind of mentorship, code review culture, and pace where you do your best work.' },
  { starterId: 'hr-06', category: 'hr', difficulty: 'medium', tags: ['priorities'], text: 'How do you handle competing deadlines across coursework, interviews, and side projects?' },
  { starterId: 'hr-07', category: 'hr', difficulty: 'easy', tags: ['goals'], text: 'What do you hope to learn and contribute during your first six months in this role?' },
  { starterId: 'hr-08', category: 'hr', difficulty: 'easy', tags: ['questions'], text: 'What two thoughtful questions would you ask the hiring manager about the team and roadmap?' },

  // Other / Engineering Craft (8)
  { starterId: 'oth-01', category: 'other', difficulty: 'easy', tags: ['git'], text: 'Explain the difference between git merge and git rebase, and when you avoid rebasing.' },
  { starterId: 'oth-02', category: 'other', difficulty: 'easy', tags: ['testing'], text: 'Compare unit, integration, and end-to-end tests in terms of confidence, speed, and maintenance cost.' },
  { starterId: 'oth-03', category: 'other', difficulty: 'medium', tags: ['ci-cd'], text: 'What checks belong in a pull-request CI pipeline so broken builds rarely reach main?' },
  { starterId: 'oth-04', category: 'other', difficulty: 'medium', tags: ['code-review'], text: 'How do you distinguish blocking issues from optional style suggestions during a code review?' },
  { starterId: 'oth-05', category: 'other', difficulty: 'easy', tags: ['linux'], text: 'Which command-line tools do you reach for first when investigating high CPU or a process stuck on a port?' },
  { starterId: 'oth-06', category: 'other', difficulty: 'medium', tags: ['api'], text: 'How would you evolve a REST API response without breaking existing clients?' },
  { starterId: 'oth-07', category: 'other', difficulty: 'easy', tags: ['estimation'], text: 'What do you do when you realize halfway through a sprint that an estimate was far too optimistic?' },
  { starterId: 'oth-08', category: 'other', difficulty: 'medium', tags: ['ethics'], text: 'Give an example of a privacy or accessibility issue you would push back on even under launch pressure.' },
];

module.exports = {
  STARTER_QUESTIONS,
};
