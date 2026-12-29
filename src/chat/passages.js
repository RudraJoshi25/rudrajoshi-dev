/* PersonaQuery's index as the page sees it. After the index is rebuilt, regenerate the list:
   node scripts/passages.mjs <path to app/backend/storage/chunks.jsonl> */

/** Fingerprint of a passage's first 120 characters, so a live source lights the exact cell even when titles repeat.
 * @param {string} text */
export const keyOf = (text) => { let h = 5381; for (const c of text.replace(/\s+/g, ' ').trim().slice(0, 120)) h = ((h * 33) ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
/** The number of the first card whose title starts like this. A missing one throws, so the build fails instead of citing the wrong card.
 * @param {string} title */
export const cardAt = (title) => { const i = PASSAGES.findIndex((p) => p[1].startsWith(title)); if (i < 0) throw new Error(`No passage is titled "${title}"`); return i + 1; };

/* group, title, fingerprint, in index order. Generated: do not edit. */
/** @type {[string, string, string][]} */
export const PASSAGES = [
  ["cv","Rudra Joshi","18tu2o"],
  ["cv","Summary","a3sfan"],
  ["cv","Technical skills","n3qzve"],
  ["cv","Technical skills","17owqrb"],
  ["cv","Key projects","qsiz5j"],
  ["cv","Key projects","1agdzly"],
  ["cv","Key projects","1i688la"],
  ["cv","Key projects","1xtheek"],
  ["cv","Publications and patents","usi29v"],
  ["cv","Experience","1uw4iwl"],
  ["cv","Education","7ut27a"],
  ["aw","Publications, awards and certifications","1g26r5j"],
  ["aw","IEEE Best Paper Award, AIST 2022","1ugq18"],
  ["aw","Achiever's Award, GSFC University","ts11av"],
  ["aw","UOW Postgraduate Academic Excellence Scholarship (2023)","104ptmu"],
  ["aw","Intelligent Face Recognition System using Deep Recurrent Neural Network","10u5tnt"],
  ["aw","GUJCOST / DST Short Term Training Programme, Machine Learning and IoT","9phcd3"],
  ["aw","AI in Action Job Simulation, Forage","1fvcd6j"],
  ["aw","Getting Started with Spring Boot","1ta88as"],
  ["aw","Machine Learning with Python","1vya1ed"],
  ["aw","Introduction to Generative AI","12budsi"],
  ["aw","Game Development with Unity 3D, Workshop","1gz8x55"],
  ["aw","VIGYAN 2.0 Hackathon 2022, State Level Science Competition","ixu28v"],
  ["aw","IoT Challenge 2020, Aakaar'20, IIT Bombay","1aihvjc"],
  ["aw","National Level E-Quiz on Artificial Intelligence and Machine Learning","trzb02"],
  ["aw","Online Quiz on Data Structures","19mkicz"],
  ["aw","Quiz Competition on Fire and Safety","omu5rc"],
  ["aw","Paper Presentation, International Conference Research Paper Presentation","1j5zf2m"],
  ["aw","UOWx Record, Indigenous Nationals Event Assistant","9cprb8"],
  ["ed","Master of Computer Science, University of Wollongong","173htpq"],
  ["ed","Subjects, Master of Computer Science","ud97qc"],
  ["ed","Results, Master of Computer Science","1ipmyno"],
  ["ed","Bachelor of Technology, Computer Science and Engineering, GSFC University","1nf3p4a"],
  ["ed","Subjects, B.Tech","1xwimko"],
  ["ed","Research and activities, B.Tech","1w1wpjr"],
  ["li","Rudra Joshi on LinkedIn","1a7ui6c"],
  ["li","About","trm2ma"],
  ["li","Work experience","1u4dovm"],
  ["li","Independent AI Engineer, Jul 2023 – present","15kfo01"],
  ["li","Android Developer, Technoride Solution Private Ltd, Vadodara, India (Jan 2023 – Jun 2023)","1y5zohw"],
  ["li","Multi Domain Intern, Tntra, Vadodara, India (Sep 2022 – Dec 2022)","1j4hxu2"],
  ["li","Full Stack Intern (Summer Intern), Tntra, Vadodara, India (Jun 2022 – Jul 2022)","30u4n5"],
  ["li","University activities","z719z8"],
  ["li","Hobbies and interests","1yybw9j"],
  ["li","Skills on LinkedIn: AI, data and backend","1htl9l8"],
  ["li","Skills on LinkedIn: web, mobile, cloud and general","1tf5wxl"],
  ["pr","Projects","d589wi"],
  ["pr","PersonaQuery, grounded RAG over personal documents","1md1y0n"],
  ["pr","PersonaQuery retrieval pipeline","66irrb"],
  ["pr","PersonaQuery engineering and evaluation","1fnrzpr"],
  ["pr","LLMRouter, LLM gateway that picks the model","14td9di"],
  ["pr","LLMRouter status, tests and known limits","1sygc4f"],
  ["pr","HealthEcho, symptom analysis chatbot","5ab016"],
  ["pr","JobPilot / job-agent, multi-agent job application pipeline","m09hbt"],
  ["pr","JobPilot models, stack and status","grbzg8"],
  ["pr","Deep Reinforcement Learning, algorithm benchmarking study","10i5d5t"],
  ["pr","Cognitive-Chair, brain-sensing wheelchair","6dnzau"],
  ["pr","Personal portfolio site","f0smg1"],
];
