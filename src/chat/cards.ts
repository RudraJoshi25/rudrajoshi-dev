/* PersonaQuery's index as the page sees it: 58 passages in index order. Titles only; the text stays on the server. */
import type { Part, Source } from './client';

export const GROUPS = [
  { id: 'cv', label: 'CV', file: 'Rudra_CV.pdf' }, { id: 'aw', label: 'Awards', file: 'awards-and-certifications.md' }, { id: 'ed', label: 'Education', file: 'education.md' },
  { id: 'li', label: 'LinkedIn', file: 'linkedin-profile.md' }, { id: 'pr', label: 'Projects', file: 'projects.md' },
] as const;

export const CARDS: { group: string; title: string }[] = ([
  ["cv","Rudra Joshi"],
  ["cv","Summary"],
  ["cv","Technical skills"],
  ["cv","Technical skills"],
  ["cv","Key projects"],
  ["cv","Key projects"],
  ["cv","Key projects"],
  ["cv","Key projects"],
  ["cv","Publications and patents"],
  ["cv","Experience"],
  ["cv","Education"],
  ["aw","IEEE Best Paper Award, AIST 2022"],
  ["aw","Achiever's Award, GSFC University"],
  ["aw","UOW Postgraduate Academic Excellence Scholarship (2023)"],
  ["aw","Intelligent Face Recognition System using Deep Recurrent Neural Network"],
  ["aw","GUJCOST / DST Short Term Training Programme, Machine Learning and IoT"],
  ["aw","AI in Action Job Simulation, Forage"],
  ["aw","Getting Started with Spring Boot"],
  ["aw","Machine Learning with Python"],
  ["aw","Introduction to Generative AI"],
  ["aw","Game Development with Unity 3D, Workshop"],
  ["aw","VIGYAN 2.0 Hackathon 2022, State Level Science Competition"],
  ["aw","IoT Challenge 2020, Aakaar'20, IIT Bombay"],
  ["aw","National Level E-Quiz on Artificial Intelligence and Machine Learning"],
  ["aw","Online Quiz on Data Structures"],
  ["aw","Quiz Competition on Fire and Safety"],
  ["aw","Paper Presentation, International Conference Research Paper Presentation"],
  ["aw","UOWx Record, Indigenous Nationals Event Assistant"],
  ["ed","Master of Computer Science, University of Wollongong"],
  ["ed","Subjects studied (Master of Computer Science)"],
  ["ed","Highlights"],
  ["ed","Bachelor of Technology, Computer Science and Engineering, GSFC University"],
  ["ed","Subjects studied (B.Tech)"],
  ["ed","Highlights"],
  ["li","LinkedIn Profile"],
  ["li","Headline"],
  ["li","About"],
  ["li","Independent AI Engineer, Jul 2023 – present"],
  ["li","Android Developer, Technoride Solution Private Ltd, Vadodara, India (Jan 2023 – Jun 2023)"],
  ["li","Multi Domain Intern, Tntra, Vadodara, India (Sep 2022 – Dec 2022)"],
  ["li","Full Stack Intern (Summer Intern), Tntra, Vadodara, India (Jun 2022 – Jul 2022)"],
  ["li","University of Wollongong, Master's degree (Jul 2023 – Jul 2025)"],
  ["li","GSFC University, Bachelor of Technology, BTech (Aug 2019 – Jun 2023)"],
  ["li","Skills"],
  ["li","Skills"],
  ["li","Honors"],
  ["li","Publications and Patents"],
  ["li","Projects"],
  ["pr","PersonaQuery, grounded RAG over personal documents"],
  ["pr","PersonaQuery, grounded RAG over personal documents"],
  ["pr","PersonaQuery, grounded RAG over personal documents"],
  ["pr","HealthEcho, symptom analysis chatbot"],
  ["pr","JobPilot / job-agent, multi-agent job application pipeline"],
  ["pr","JobPilot / job-agent, multi-agent job application pipeline"],
  ["pr","Deep Reinforcement Learning, algorithm benchmarking study"],
  ["pr","Cognitive-Chair, brain-sensing wheelchair"],
  ["pr","Cognitive-Chair, brain-sensing wheelchair"],
  ["pr","Personal portfolio site"],
] as const).map(([group, title]) => ({ group, title }));

/* Fingerprint of each passage's first 120 characters, so a live source lights the exact cell even when titles repeat.
   Regenerate when the index is rebuilt. An unknown passage is still cited, it just has no cell. */
const KEYS = '18tu2o a3sfan n3qzve 17owqrb qsiz5j 1agdzly 12kny33 1xtheek m1gf2a 1uw4iwl 7ut27a 1ugq18 1dgccii 104ptmu 68y2t2 9phcd3 1fvcd6j 1ta88as 1vya1ed 12budsi 1gz8x55 ixu28v 1aihvjc trzb02 1k8t52g omu5rc 1j5zf2m 9cprb8 1l6mqpl 1u5nn9w 1owim7n 1vl7e6e p4kakx u2x6pu 1cnultp 1b5tc76 1e8c3f0 13wb7up 14d78ze ccwueu 1e3b99x n5u9xm 1x36257 1sx6a5q 1kb775k s7btvb lo2h8h mw8460 o88qu0 6lhwqo 195o07a uwtfwv 16ps6x0 1m7p8d0 12qtiwf 6dnzau b4uniu ndn7tc'.split(' ');
export const keyOf = (text: string) => { let h = 5381; for (const c of text.replace(/\s+/g, ' ').trim().slice(0, 120)) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0; return h.toString(36); };
/** 1 to 58, or 0 when the passage is not one we know. */
export const cardOf = (snippet: string) => KEYS.indexOf(keyOf(snippet)) + 1;

/* Verbatim fragments of the passages; an ellipsis marks a cut. scenes/cabinet/data.js keeps its own copy of the titles and some excerpts. */
const TEXT: Record<number, string> = {
  3: 'Frameworks & Libraries : FastAPI, Express.js, Next.js, React, Node.js … Cloud & Tooling : AWS EC2, Docker, Git, GitHub Actions CI/CD',
  10: 'Tntra Engineering Jun 2022 – Dec 2022 … Engineering Intern (Full Stack + Multi-Domain) … Built and shipped web app modules in an industry workflow; completed multi-domain training (web dev, cloud, security)',
  15: 'Application No.: 202211058943 A … Filed: 15 October 2022 … Published: Patent Office Journal No. 42/2022, dated 21 October 2022',
  29: 'Degree: Master of Computer Science … Major: Machine Learning and Big Data … Years: 2023 – 2025',
  32: 'Institution: GSFC University, Vadodara, Gujarat, India … Degree: Bachelor of Technology in Computer Science and Engineering … Admitted: 2019 … Graduated: 2023',
  38: 'Self-directed work building PersonaQuery and HealthEcho end-to-end',
  39: 'Built an Android application end-to-end with a Spring Boot REST API backend and a MySQL database',
  49: 'A retrieval-augmented generation assistant that answers questions about Rudra … with inline citations … Dense embeddings … Sparse keyword search … Fusion: Reciprocal Rank Fusion',
  50: 'Answers must cite their sources … a cite-only-if-used rule strips sources the model did not actually rely on … The CI gate fails the build',
  56: 'An AI-based brain-sensing wheelchair for paraplegic and quadriplegic users, controlled through EEG and EOG signals … Best Paper Award at the 4th International Conference on Artificial Intelligence and Speech Technology (AIST-2022)',
};
const source = (card: number, i: number): Source => ({ n: i + 1, card, title: CARDS[card - 1].title, file: GROUPS.find((g) => g.id === CARDS[card - 1].group)!.file, snippet: TEXT[card] });
const prepare = (chip: string, q: string, said: [string, number][]) => ({ chip, q, parts: said.flatMap(([text], i): Part[] => [text, i + 1]), sources: said.map(([, card], i) => source(card, i)) });
export const PREPARED = [
  prepare("My research", "What have you published?", [["I co-authored a paper on a wheelchair steered by brain signals. It won Best Paper at AIST 2022.", 56], [" I also have a published Indian patent application on face recognition.", 15]]),
  prepare("Beyond AI", "What have you built beyond AI?", [["An Android app with a Spring Boot API and MySQL at Technoride Solution", 39], [", and web app modules as an intern at Tntra.", 10], [" My stack also covers React, Next.js and Docker.", 3]]),
  prepare("How this works", "How does PersonaQuery find an answer?", [["It searches the passages twice, by keyword and by meaning, and merges the two rankings.", 49], [" Then it has to cite what it used. If retrieval quality regresses, the build fails.", 50]]),
  prepare("My background", "Where have you studied and worked?", [["I have a Master of Computer Science from the University of Wollongong, with a major in Machine Learning and Big Data.", 29], [" My first degree is a B.Tech in Computer Science and Engineering from GSFC University.", 32], [" I’ve been an independent AI engineer since July 2023.", 38], [" Before that I was an Android developer at Technoride Solution", 39], [" and an intern at Tntra, first full stack, then multi-domain.", 10]]),
];
