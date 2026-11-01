import { useEffect, useRef, useState } from "react";
import { Activity, ChatQuote, FileEarmarkText, GraphUp, HeartPulse, JournalText } from "react-bootstrap-icons";
import { ProjectTile } from "./ProjectTile";
import { openAskAI } from "./AskAI";
import { registerNested } from "./Deck";
import { gsap, reducedMotion, useDeckMode, useSectionReveal } from "../lib/motion";
import "./Projects.css";

const PANELS = {
  projects: [
    {
      title: "HealthEcho",
      description:
        "Symptom-analysis chatbot: describe symptoms in plain text and get brief health advice from a hosted LLM. A Next.js 15 frontend (TypeScript, Tailwind) posts to an Express.js backend that calls Together AI's Mixtral-8x7B-Instruct.",
      stack: ["Next.js 15", "Express.js", "Together AI · Mixtral", "TypeScript + Tailwind"],
      tile: {
        icon: HeartPulse,
        label: "Project 01",
        artifact: "POST /api/analyze/symptoms",
        sub: "Next.js · Express · Mixtral-8x7B",
      },
      url: "https://healthecho.vercel.app/",
      cta: "Visit site",
      askPrompt: "Tell me about HealthEcho — what was the hardest part to build?",
    },
    {
      title: "PersonaQuery",
      description:
        "A RAG-grounded AI twin that answers questions about me with citations from my resume, paper and patent. Qwen3.8-27B on Groq with hybrid BM25 + vector retrieval; scores 94.4% (17/18) on my golden-set eval. You're on the site it lives in — the PQ orb in the corner is this project.",
      stack: ["Qwen3.8-27B on Groq", "Hybrid BM25 + vector", "Cited answers", "FastAPI"],
      tile: {
        icon: ChatQuote,
        label: "Project 02",
        artifact: "Rudra built a RAG service with hybrid retrieval",
        cite: "1",
        long: true,
        sub: "Qwen3.8-27B · BM25 + dense · ColBERT",
      },
      url: null,
      cta: "Try it right here",
      onCta: () => openAskAI("What makes PersonaQuery's retrieval pipeline interesting?"),
      askPrompt: "How does PersonaQuery's RAG pipeline work under the hood?",
    },
    {
      title: "Deep Reinforcement Learning",
      description:
        "Benchmarked PPO, SAC and TD3 across OpenAI Gym and MuJoCo environments — reward convergence, stability and sample efficiency across seeds.",
      stack: ["PPO / SAC / TD3", "OpenAI Gym", "MuJoCo", "PyTorch"],
      tile: {
        icon: GraphUp,
        label: "Project 03",
        artifact: "PPO · SAC · TD3",
        sub: "OpenAI Gym · MuJoCo",
      },
      url: "https://github.com/RudraJoshi25/Deep-Reinforcement-Learning",
      cta: "View on GitHub",
      askPrompt: "What did the PPO vs SAC vs TD3 comparison actually find?",
    },
    {
      title: "Cognitive Chair",
      description:
        "Brain-controlled wheelchair for paraplegic and quadriplegic users, driven by EEG and EOG signals. Published at IEEE.",
      stack: ["EEG / EOG", "Signal processing", "Embedded", "Assistive tech"],
      tile: {
        icon: Activity,
        label: "Project 04",
        artifact: "EEG · EOG → control",
        sub: "Brain-sensing wheelchair",
      },
      url: "https://ieeexplore.ieee.org/document/10065338",
      cta: "Read the paper",
      askPrompt: "Explain the Cognitive Chair project and how the EEG/EOG control works.",
    },
  ],
  publications: [
    {
      title: "Cognitive Chair — IEEE Research Paper",
      description:
        "Cognitive-Chair: AI based advanced Brain Sensing Wheelchair for Paraplegic/Quadriplegic people. A wheelchair controlled through EEG and EOG signals. Won the Best Paper Award at AIST-2022 and is published in IEEE Xplore.",
      stack: ["IEEE Xplore", "EEG / EOG", "Best Paper, AIST-2022"],
      tile: {
        icon: JournalText,
        label: "Paper",
        artifact: "IEEE Xplore 10065338",
        sub: "AIST 2022 · Best Paper · co-author",
      },
      url: "https://ieeexplore.ieee.org/document/10065338",
      cta: "Read on IEEE Xplore",
      askPrompt: "Summarise the Cognitive Chair research paper — what does it propose?",
    },
    {
      title: "Patent Application",
      description:
        "Indian patent application 202211058943 A, 'Intelligent Face Recognition System using Deep Recurrent Neural Network'. Filed 15 Oct 2022 and published in Patent Office Journal 42/2022 on 21 Oct 2022.",
      stack: ["Indian patent", "Published application", "IN 202211058943 A"],
      tile: {
        icon: FileEarmarkText,
        label: "Patent",
        artifact: "IN 202211058943 A",
        sub: "Filed 15 Oct 2022 · Published 21 Oct 2022",
      },
      url: null,
      cta: null,
      askPrompt: "Explain the patent application in plain English — what does it claim?",
    },
  ],
};

const TABS = [
  { key: "projects", label: "Projects" },
  { key: "publications", label: "Publications" },
];

export const Projects = () => {
  const [activeTab, setActiveTab] = useState("projects");
  const [panelIndex, setPanelIndex] = useState(0);
  const rootRef = useRef(null);
  const trackRef = useRef(null);
  const viewportRef = useRef(null);
  const tabRef = useRef(activeTab);
  const indexRef = useRef(0);
  tabRef.current = activeTab;

  const deckMode = useDeckMode();

  /* Scroll mode entrance (the deck's slide is the desktop entrance). */
  useSectionReveal(
    rootRef,
    "projects",
    deckMode
      ? null
      : () =>
          gsap
            .timeline({ defaults: { ease: "power3.out" } })
            .from(".pq-show-head > *", { y: 30, opacity: 0, duration: 0.5, stagger: 0.1 })
            .from(".pq-show-viewport", { y: 30, opacity: 0, duration: 0.6 }, 0.2)
            .from(".pq-show-footer", { opacity: 0, duration: 0.4 }, 0.45)
  );

  const revealPanel = (i, delay) => {
    const panel = trackRef.current?.children[i];
    if (!panel || reducedMotion()) return;
    gsap.fromTo(
      panel.querySelectorAll(".pq-show-info > *"),
      { y: 22, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, delay, ease: "power2.out" }
    );
  };

  const showProgress = (i, instant) =>
    gsap.to(".pq-show-progress-fill", {
      scaleX: (i + 1) / PANELS[tabRef.current].length,
      duration: instant ? 0 : 0.8,
      ease: "power3.inOut",
    });

  const slideTo = (i, instant = false) => {
    /* Scroll mode: the viewport is a native scroll-snap carousel. Scroll it
       and let the observer below sync dots, progress and the reveal. */
    if (!deckMode) {
      viewportRef.current?.scrollTo({
        left: i * viewportRef.current.clientWidth,
        behavior: instant || reducedMotion() ? "auto" : "smooth",
      });
      return;
    }
    indexRef.current = i;
    setPanelIndex(i);
    const x = -i * (viewportRef.current?.clientWidth || 0);
    if (instant) {
      gsap.set(trackRef.current, { x });
    } else {
      gsap.to(trackRef.current, { x, duration: 0.8, ease: "power3.inOut" });
      revealPanel(i, 0.35);
    }
    showProgress(i, instant);
  };

  /* Scroll mode: whichever panel is mostly in the carousel is current.
     Like the desktop slide, an incoming panel's text hides the moment it
     starts entering and staggers back in once the panel has arrived. */
  useEffect(() => {
    if (deckMode) return;
    indexRef.current = 0;
    setPanelIndex(0);
    showProgress(0, true);
    const panels = [...trackRef.current.children];
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const i = panels.indexOf(entry.target);
          if (i === indexRef.current) return;
          if (entry.intersectionRatio < 0.6) {
            if (!reducedMotion()) gsap.set(entry.target.querySelectorAll(".pq-show-info > *, .pq-tile"), { opacity: 0 });
            return;
          }
          indexRef.current = i;
          setPanelIndex(i);
          showProgress(i, false);
          revealPanel(i, 0.05);
          if (!reducedMotion()) gsap.to(entry.target.querySelector(".pq-tile"), { opacity: 1, duration: 0.4, ease: "power1.out" });
        });
      },
      { root: viewportRef.current, threshold: [0.02, 0.6] }
    );
    panels.forEach((p) => io.observe(p));
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckMode, activeTab]);

  /* The deck offers us every wheel step while this section is on stage.
     We consume it — sliding one panel sideways — only when the pointer is
     over the panel area. Scrolling with the cursor in the margins above or
     below is an explicit "skip the carousel", so we decline and let the
     deck move to the next section. */
  useEffect(() => {
    if (!deckMode) return;
    return registerNested("projects", (dir, ctx) => {
      if (ctx) {
        const box = viewportRef.current?.getBoundingClientRect();
        const inPanel = box && ctx.y >= box.top && ctx.y <= box.bottom;
        if (!inPanel) return false;
      }
      const next = indexRef.current + dir;
      if (next < 0 || next >= PANELS[tabRef.current].length) return false;
      slideTo(next);
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckMode]);

  /* AI citation chips flip tabs from outside. */
  useEffect(() => {
    const onSelectTab = (e) => {
      const tab = e?.detail?.tab;
      if (tab && PANELS[tab]) switchTab(tab);
    };
    window.addEventListener("pq:select-project-tab", onSelectTab);
    return () => window.removeEventListener("pq:select-project-tab", onSelectTab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* Keep alignment honest on resize; seed the progress bar on mount. */
  useEffect(() => {
    if (!deckMode) return;
    slideTo(0, true);
    const onResize = () => slideTo(indexRef.current, true);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deckMode]);

  const switchTab = (key) => {
    if (key === tabRef.current) return;
    setActiveTab(key);
    tabRef.current = key;
    slideTo(0, true);
  };

  const panels = PANELS[activeTab];

  return (
    <section className={`pq-show${deckMode ? "" : " pq-show-swipe"}`} id="projects" ref={rootRef}>
      <div className="pq-show-head">
        <div className="pq-show-head-left">
          <span className="pq-kicker">02 &mdash; Work</span>
          <h2>{activeTab === "projects" ? "Projects" : "Publications"}</h2>
        </div>
        <div className="pq-show-tabs" role="tablist" aria-label="Work categories">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={activeTab === t.key}
              className={`pq-show-tab${activeTab === t.key ? " pq-show-tab-active" : ""}`}
              data-cursor="link"
              onClick={() => switchTab(t.key)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="pq-show-viewport" ref={viewportRef}>
        <div className="pq-show-track" ref={trackRef}>
          {panels.map((p, i) => {
            const mediaClickable = Boolean(p.url || p.onCta);
            const mediaAction = () => {
              if (p.onCta) return p.onCta();
              if (p.url) window.open(p.url, "_blank", "noopener,noreferrer");
            };

            return (
              <article className="pq-show-panel" key={p.title}>
                <div
                  className={`pq-show-media${mediaClickable ? " pq-show-media-clickable" : ""}`}
                  data-cursor={mediaClickable ? "view" : "ask"}
                  onClick={mediaClickable ? mediaAction : () => openAskAI(p.askPrompt)}
                  role={mediaClickable ? "link" : "button"}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") (mediaClickable ? mediaAction : () => openAskAI(p.askPrompt))();
                  }}
                  aria-label={p.url ? `Open ${p.title}` : p.title}
                >
                  <ProjectTile {...p.tile} />
                </div>

                <div className="pq-show-info">
                  <span className="pq-show-index">
                    {String(i + 1).padStart(2, "0")} / {String(panels.length).padStart(2, "0")}
                  </span>
                  <h3>{p.title}</h3>
                  <p>{p.description}</p>
                  <ul className="pq-show-stack">
                    {p.stack.map((s) => (
                      <li key={s}>{s}</li>
                    ))}
                  </ul>
                  <div className="pq-show-actions">
                    {p.cta && p.url && (
                      <a
                        className="pq-show-cta"
                        href={p.url}
                        target="_blank"
                        rel="noreferrer"
                        data-cursor="link"
                      >
                        {p.cta} &rarr;
                      </a>
                    )}
                    {p.cta && !p.url && p.onCta && (
                      <button type="button" className="pq-show-cta" data-cursor="ask" onClick={p.onCta}>
                        {p.cta} &rarr;
                      </button>
                    )}
                    <button
                      type="button"
                      className="pq-show-ask"
                      data-cursor="ask"
                      onClick={() => openAskAI(p.askPrompt)}
                    >
                      Ask about this
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <div className="pq-show-footer">
        <div className="pq-show-progress" aria-hidden="true">
          <div className="pq-show-progress-fill" />
        </div>
        <div className="pq-show-dots" role="group" aria-label="Panels">
          {panels.map((p, i) => (
            <button
              key={p.title}
              type="button"
              aria-label={`Go to ${p.title}`}
              aria-current={i === panelIndex ? "true" : undefined}
              className={`pq-show-dot${i === panelIndex ? " pq-show-dot-active" : ""}`}
              data-cursor="link"
              onClick={() => slideTo(i)}
            />
          ))}
        </div>
        <span className="pq-show-hint">
          {deckMode ? (
            <>Scroll over a panel to browse &mdash; scroll outside it to skip ahead</>
          ) : (
            "Swipe to browse"
          )}
        </span>
      </div>
    </section>
  );
};
