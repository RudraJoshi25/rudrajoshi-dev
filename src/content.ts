/* Every fact on the site lives here. Sources: the project repositories and Rudra's own profile export.
   Do not add a number, date, claim or adjective of achievement that is not in this file. */
export const me = { name: 'Rudra Joshi', role: 'AI engineer', city: 'Sydney', email: 'hello@rudrajoshi.dev',
  linkedin: 'https://www.linkedin.com/in/rudrajoshi-ai', github: 'https://github.com/RudraJoshi25',
  punchline: 'I build AI that knows when it doesn’t know.',
  sub: 'AI engineer in Sydney. Co-author of the Best Paper at AIST 2022.' };

export type Project = { id: string; name: string; kind: string; status: string; tags: string[]; line: string; problem: string; approach: string; result: string;
  scene?: 'cabinet' | 'marbles' | 'pins'; links: { label: string; href: string }[] };
export const projects: Project[] = [
  { id: 'personaquery', name: 'PersonaQuery', kind: 'Question answering over my own documents', status: 'Live on this site', tags: ['AI apps', 'Backend'], scene: 'cabinet',
    line: 'Ask about me. It answers from 58 passages and shows which ones it used.',
    problem: 'One research paper filled 69 of the 84 passages, so questions about me came back with wheelchair research.',
    approach: 'I gave each type of document its own passage size. Search runs twice, by keyword and by meaning, then ColBERT, a reranker, scores all 58 passages for the final order. A few passages that sum me up go with every question. An answer without a citation is blocked.',
    result: 'It finds the right evidence for all 18 questions in my own test set, within its top eight passages. On 40 more questions, written without seeing the documents, it finds 97% of the evidence needed, up from 80%. The build fails below 90%.',
    links: [{ label: 'GitHub', href: 'https://github.com/RudraJoshi25/personaquery-rag-agent' }] },
  { id: 'llmrouter', name: 'LLMRouter', kind: 'A gateway that picks the model', status: 'MVP, not load-tested', tags: ['AI apps', 'Backend'], scene: 'marbles',
    line: 'Easy prompts go to the cheap model. Hard ones earn the strong one.',
    problem: 'Sending every prompt to the strongest model wastes money, and one provider going down takes the product with it.',
    approach: 'A Go gateway asks a Python service to score each prompt from 0 to 1. From 0.5 up it takes the strong model. It reads the first line of an answer before committing, so it can still switch provider.',
    result: 'If the strong model goes down, the cheap one answers and the reply is marked as degraded. All 53 tests pass. The scorer still gets fooled: it rates “Is P equal to NP?” as easy. Claude wrote the first version at my direction.',
    links: [{ label: 'GitHub', href: 'https://github.com/RudraJoshi25/LLMRouter' }] },
  { id: 'cognitive-chair', name: 'Cognitive Chair', kind: 'Published research', status: 'Best Paper, AIST 2022', tags: ['Research'], scene: 'pins',
    line: 'A wheelchair steered by brain and eye signals.',
    problem: 'An electric wheelchair needs a joystick, and some people cannot use one.',
    approach: 'Electrodes pick up EEG and EOG, the electrical activity of the brain and the eyes. The system draws features from that signal, decodes the movement someone intends and drives the motors.',
    result: 'Best Paper at the 4th International Conference on Artificial Intelligence and Speech Technology. I am a co-author; we did the research during my B.Tech at GSFC University.',
    links: [{ label: 'Read the paper', href: 'https://ieeexplore.ieee.org/document/10065338' }] },
  { id: 'jobpilot', name: 'JobPilot', kind: 'Agents that prepare job applications', status: 'Prototype', tags: ['AI apps', 'Automation'],
    line: 'Agents fill in the form. A person presses submit.',
    problem: 'Applying for jobs means retyping the same facts into forms that all work differently.',
    approach: 'A model plans how to fill each form and code checks the plan. Too few fields, or an error, sends it to a manual queue. Text scraped from the web is marked untrusted.',
    result: 'When it cannot tell whether an application went through, it says “uncertain” instead of guessing. It has no measured results yet.', links: [] },
  { id: 'healthecho', name: 'HealthEcho', kind: 'Symptom chat', status: 'Side project', tags: ['AI apps', 'Web'],
    line: 'Describe a symptom in plain words and get brief general advice.',
    problem: 'People describe how they feel in sentences, and most symptom checkers want checkboxes.',
    approach: 'A Next.js and TypeScript front end sends the text to an Express service, which calls a hosted Mixtral model and types the reply back.',
    result: 'A working full-stack app. It gives general information and is no substitute for a doctor.', links: [] },
  { id: 'deep-rl', name: 'Deep RL study', kind: 'Reinforcement learning', status: 'Study', tags: ['Research'],
    line: 'Four algorithms learn to move, compared across random seeds.',
    problem: 'One good training run can flatter a weak algorithm.',
    approach: 'DDPG, TD3, SAC and PPO on continuous control tasks in Gym and MuJoCo, organised as six research questions.',
    result: 'It compares reward convergence, training stability and sample efficiency instead of a single best score.',
    links: [{ label: 'GitHub', href: 'https://github.com/RudraJoshi25/Deep-Reinforcement-Learning' }] },
];

/* Newest first. `big` marks the three a reader should not miss. */
export const path = [
  { when: 'Jul 2023 to now', what: 'Independent AI engineer', where: 'Sydney', note: '', big: true },
  { when: 'Jul 2023 to Jul 2025', what: 'Master of Computer Science', where: 'University of Wollongong', note: 'Machine Learning and Big Data major. Academic Excellence Scholarship.', big: true },
  { when: 'Jan to Jun 2023', what: 'Android developer', where: 'Technoride Solution, Vadodara', note: 'Built an Android app end to end, with a Spring Boot API and MySQL behind it.' },
  { when: 'Dec 2022', what: 'Best Paper, AIST 2022', where: 'Cognitive Chair', note: 'Co-author. Published in IEEE Xplore.', big: true },
  { when: 'Oct 2022', what: 'Patent application published', where: 'India, 202211058943 A', note: 'Face recognition with a deep recurrent neural network.' },
  { when: 'Jun to Dec 2022', what: 'Intern, full stack then multi-domain', where: 'Tntra, Vadodara', note: 'Built web applications, then trained in data science, IoT, security and cloud.' },
  { when: 'Aug 2019 to Jun 2023', what: 'B.Tech, Computer Science and Engineering', where: 'GSFC University, Vadodara', note: 'Achiever’s Award, 2021–22.' },
];

/* Skill comb. `proof` is a project id or a line of evidence. No self-given scores: points are the visitor's to spend. */
export const skillGroups = ['AI', 'Backend', 'Web', 'Mobile', 'Cloud and tools', 'Research'] as const;
export const skills: { name: string; group: (typeof skillGroups)[number]; proof: string }[] = [
  { name: 'RAG', group: 'AI', proof: 'personaquery' }, { name: 'LLM APIs', group: 'AI', proof: 'llmrouter' }, { name: 'Evals', group: 'AI', proof: 'personaquery' }, { name: 'Agents', group: 'AI', proof: 'jobpilot' }, { name: 'Vector search', group: 'AI', proof: 'personaquery' }, { name: 'Prompting', group: 'AI', proof: 'jobpilot' },
  { name: 'Python', group: 'Backend', proof: 'personaquery' }, { name: 'FastAPI', group: 'Backend', proof: 'personaquery' }, { name: 'Go', group: 'Backend', proof: 'llmrouter' }, { name: 'Node', group: 'Backend', proof: 'healthecho' }, { name: 'MySQL', group: 'Backend', proof: 'Android app at Technoride' }, { name: 'Spring Boot', group: 'Backend', proof: 'Android app at Technoride' },
  { name: 'React', group: 'Web', proof: 'This site' }, { name: 'TypeScript', group: 'Web', proof: 'This site' }, { name: 'Next.js', group: 'Web', proof: 'healthecho' }, { name: 'three.js', group: 'Web', proof: 'This site' },
  { name: 'Android', group: 'Mobile', proof: 'Android app at Technoride' }, { name: 'Java', group: 'Mobile', proof: 'Android app at Technoride' },
  { name: 'Docker', group: 'Cloud and tools', proof: 'personaquery' }, { name: 'Cloud Run', group: 'Cloud and tools', proof: 'personaquery' }, { name: 'CI/CD', group: 'Cloud and tools', proof: 'personaquery' }, { name: 'AWS', group: 'Cloud and tools', proof: 'Listed on my CV' }, { name: 'Playwright', group: 'Cloud and tools', proof: 'jobpilot' },
  { name: 'Deep RL', group: 'Research', proof: 'deep-rl' }, { name: 'EEG and EOG', group: 'Research', proof: 'cognitive-chair' }, { name: 'Computer vision', group: 'Research', proof: 'Master’s coursework' }, { name: 'Machine learning', group: 'Research', proof: 'deep-rl' },
];

/* Off the clock. Rudra gave these six and nothing more: no years, teams, places or favourites. */
export const human = [
  { id: 'guitar', label: 'Guitar', line: '' },
  { id: 'basketball', label: 'Basketball', line: 'State level' },
  { id: 'drawing', label: 'Drawing', line: '' },
  { id: 'travel', label: 'Travelling', line: '' },
  { id: 'growth', label: 'Self-development', line: '' },
  { id: 'games', label: 'Gaming', line: '' },
];

export const quests = [
  { id: 'specs', label: 'Open the human specs' }, { id: 'head', label: 'Mess with my head' }, { id: 'cards', label: 'Turn over three projects' },
  { id: 'skills', label: 'Spend ten skill points' }, { id: 'ask', label: 'Ask my AI something' },
] as const;
