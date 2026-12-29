/* One card per chunk of PersonaQuery's own index, in index order: group, then title. */
import { PASSAGES as TITLES, cardAt } from '../../chat/passages.js';
export { TITLES };
export const STOCK = { cv: '#ffffff', aw: '#ffd63d', ed: '#93cff2', li: '#a5dec6', pr: '#ffc27a' };
export const FILES = { cv: 'Rudra_CV.pdf', aw: 'awards-and-certifications.md', ed: 'education.md', li: 'linkedin-profile.md', pr: 'projects.md' };
/* Each drawer starts at the card with this title and runs up to the next drawer. */
const FROM = [
  ['Rudra Joshi', 'Profile and skills'], ['Key projects', 'Projects, from my CV'], ['Publications and patents', 'Work, study, papers'],
  ['Publications, awards and certifications', 'Awards and patent'], ['GUJCOST', 'Certificates'], ['Game Development', 'Hackathons and events'],
  ['Master of Computer Science', 'Two degrees'], ['Rudra Joshi on LinkedIn', 'Roles, in order'], ['University activities', 'Activities and skills'],
  ['Projects', 'PersonaQuery, LLMRouter'], ['HealthEcho', 'HealthEcho, JobPilot'], ['Deep Reinforcement Learning', 'Research and this site'],
].map(([title, name]) => ({ from: cardAt(title), name }));
export const DRAWERS = FROM.map(({ from, name }, i) => ({ from, to: (FROM[i + 1]?.from ?? TITLES.length + 1) - 1, name }));
const SKILLS = cardAt('Technical skills'), GATE = cardAt('Key projects') + 2, JOBS = cardAt('Experience'), PATENT = cardAt('Intelligent Face Recognition System'), ANDROID = cardAt('Android Developer'), SEARCH = cardAt('PersonaQuery retrieval pipeline'), CHAIR = cardAt('Cognitive-Chair');
/* excerpts are verbatim fragments of the chunk */
export const CARDS = {
  [SKILLS]: { title: 'Technical skills', text: 'FastAPI, Express.js, Next.js, React, Node.js. AWS EC2, Docker, Git, GitHub Actions CI/CD, pytest' },
  [GATE]: { title: 'Key projects, PersonaQuery', text: '18-case golden-set evaluation harness; a deterministic retrieval-quality gate that fails the build on regression' },
  [JOBS]: { title: 'Experience', text: 'Built and shipped web app modules in an industry workflow; completed multi-domain training (web dev, cloud, security)' },
  [PATENT]: { title: 'Intelligent Face Recognition System', text: 'Application No. 202211058943 A. Filed 15 October 2022. Published: Patent Office Journal No. 42/2022, dated 21 October 2022' },
  [ANDROID]: { title: 'Android Developer, Technoride', text: 'Built an Android application end-to-end with a Spring Boot REST API backend and a MySQL database' },
  [SEARCH]: { title: 'PersonaQuery retrieval pipeline', text: 'Fusion: Reciprocal Rank Fusion, k=60, which combines ranks, so BM25 and cosine scores need no calibration' },
  [CHAIR]: { title: 'Cognitive-Chair, brain-sensing wheelchair', text: 'Controlled through EEG and EOG signals. Won Best Paper at AIST 2022' },
};
export const QUESTIONS = [
  { q: 'How does PersonaQuery find an answer?', a: 'It searches the cards twice, by keyword and by meaning, merges the two rankings, then has to cite what it used. If retrieval quality regresses, the build fails.', cards: [SEARCH, GATE] },
  { q: 'What have you published?', a: 'I co-authored a paper on a wheelchair steered by brain signals. It won Best Paper at AIST 2022. I also have a published Indian patent application on face recognition.', cards: [PATENT, CHAIR] },
  { q: 'What have you built beyond AI?', a: 'An Android app with a Spring Boot API and MySQL at Technoride Solution, and web app modules as an intern at Tntra. My stack also covers React, Next.js and Docker.', cards: [SKILLS, ANDROID, JOBS] },
];
