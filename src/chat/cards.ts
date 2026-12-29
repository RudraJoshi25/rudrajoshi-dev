/* The passages as cards, in index order. Titles only; the text stays on the server. */
import type { Part, Source } from './client';
import { PASSAGES, cardAt, keyOf } from './passages.js';

export const GROUPS = [
  { id: 'cv', label: 'CV', file: 'Rudra_CV.pdf' }, { id: 'aw', label: 'Awards', file: 'awards-and-certifications.md' }, { id: 'ed', label: 'Education', file: 'education.md' },
  { id: 'li', label: 'LinkedIn', file: 'linkedin-profile.md' }, { id: 'pr', label: 'Projects', file: 'projects.md' },
] as const;

export const CARDS = PASSAGES.map(([group, title]) => ({ group, title }));
/** The card's number, or 0 when the passage is not one we know: it is still cited, under the server's own title, it just has no cell. */
export const cardOf = (snippet: string) => PASSAGES.findIndex((p) => p[2] === keyOf(snippet)) + 1;

const SKILLS = cardAt('Technical skills'), JOBS = cardAt('Experience'), PATENT = cardAt('Intelligent Face Recognition System'), MASTER = cardAt('Master of Computer Science'), BTECH = cardAt('Bachelor of Technology'), NOW = cardAt('Independent AI Engineer'), ANDROID = cardAt('Android Developer'), ABOUT_PQ = cardAt('PersonaQuery, grounded RAG'), SEARCH = cardAt('PersonaQuery retrieval pipeline'), CHECKS = cardAt('PersonaQuery engineering'), CHAIR = cardAt('Cognitive-Chair');
/* Verbatim fragments of the passages; an ellipsis marks a cut. scenes/cabinet/data.js has its own, shorter ones. */
export const TEXT: Record<number, string> = {
  [SKILLS]: 'Frameworks & Libraries : FastAPI, Express.js, Next.js, React, Node.js … Cloud & Tooling : AWS EC2, Docker, Git, GitHub Actions CI/CD',
  [JOBS]: 'Tntra Engineering Jun 2022 – Dec 2022 … Engineering Intern (Full Stack + Multi-Domain) … Built and shipped web app modules in an industry workflow; completed multi-domain training (web dev, cloud, security)',
  [PATENT]: 'Application No.: 202211058943 A … Filed: 15 October 2022 … Published: Patent Office Journal No. 42/2022, dated 21 October 2022',
  [MASTER]: 'Degree: Master of Computer Science … Major: Machine Learning and Big Data … Years: 2023 – 2025',
  [BTECH]: 'Institution: GSFC University (Gujarat State Fertilizers and Chemicals University), Vadodara, Gujarat, India … Degree: Bachelor of Technology in Computer Science and Engineering … Admitted: 2019 … Graduated: 2023',
  [NOW]: "Rudra's current work is self-directed: building PersonaQuery and HealthEcho end-to-end",
  [ANDROID]: 'Rudra built an Android application end-to-end with a Spring Boot REST API backend and a MySQL database',
  [SEARCH]: 'Search by meaning … dense embeddings … Search by keyword: BM25 … Fusion: Reciprocal Rank Fusion, k=60, which combines ranks',
  [ABOUT_PQ]: 'Grounding: only the passages an answer cites are returned as its sources … A generated answer with no citation is blocked and replaced with cited text from the documents',
  [CHECKS]: 'On every push, CI runs ruff, the full pytest suite and both retrieval gates; the build fails if hit-rate@8 drops below 0.90',
  [CHAIR]: 'An AI-based brain-sensing wheelchair for paraplegic and quadriplegic users, controlled through EEG and EOG signals … Rudra co-authored the paper, which won Best Paper at AIST 2022 and is on IEEE Xplore',
};
const source = (card: number, i: number): Source => ({ n: i + 1, card, title: CARDS[card - 1].title, file: GROUPS.find((g) => g.id === CARDS[card - 1].group)!.file, snippet: TEXT[card] });
const prepare = (chip: string, q: string, said: [string, number][]) => ({ chip, q, parts: said.flatMap(([text], i): Part[] => [text, i + 1]), sources: said.map(([, card], i) => source(card, i)) });
export const PREPARED = [
  prepare("My research", "What have you published?", [["I co-authored a paper on a wheelchair steered by brain signals. It won Best Paper at AIST 2022.", CHAIR], [" I also have a published Indian patent application on face recognition.", PATENT]]),
  prepare("Beyond AI", "What have you built beyond AI?", [["An Android app with a Spring Boot API and MySQL at Technoride Solution", ANDROID], [", and web app modules as an intern at Tntra.", JOBS], [" My stack also covers React, Next.js and Docker.", SKILLS]]),
  prepare("How this works", "How does PersonaQuery find an answer?", [["It searches the passages twice, by keyword and by meaning, and merges the two rankings.", SEARCH], [" Then it has to cite what it used.", ABOUT_PQ], [" If retrieval quality regresses, the build fails.", CHECKS]]),
  prepare("My background", "Where have you studied and worked?", [["I have a Master of Computer Science from the University of Wollongong, with a major in Machine Learning and Big Data.", MASTER], [" My first degree is a B.Tech in Computer Science and Engineering from GSFC University.", BTECH], [" I’ve been an independent AI engineer since July 2023.", NOW], [" Before that I was an Android developer at Technoride Solution", ANDROID], [" and an intern at Tntra, first full stack, then multi-domain.", JOBS]]),
];
