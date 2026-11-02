import { useState, useEffect, useRef } from "react";
import { Navbar, Nav, Container } from "react-bootstrap";
import { Logo } from "./Logo";
import navIcon1 from '../assets/img/nav-icon1.svg';
import navIconGithub from '../assets/img/nav-icon-github.svg';
import navIconMail from '../assets/img/nav-icon-mail.svg';
import { openAskAI } from "./AskAI";
import { goToSection } from "./Deck";
import { CONTACT_EMAIL } from "../siteConfig";

const LINKS = [
  { id: 'home', label: 'Home' },
  { id: 'skills', label: 'Skills' },
  { id: 'projects', label: 'Projects' },
];

export const NavBar = () => {

  const [activeLink, setActiveLink] = useState('home');
  const [scrolled, setScrolled] = useState(false);
  /* Controlled so every tap (links, CTA, socials) can close the mobile menu. */
  const [expanded, setExpanded] = useState(false);
  const navRef = useRef(null);
  const expandedRef = useRef(expanded);
  expandedRef.current = expanded;
  const close = () => setExpanded(false);

  /* Publish the bar's height for scroll-margin-top. Skipped while the mobile
     menu is open — that height is temporary and would over-offset jumps. */
  useEffect(() => {
    const nav = navRef.current;
    const ro = new ResizeObserver(() => {
      if (!expandedRef.current)
        document.documentElement.style.setProperty("--pq-nav-h", `${nav.offsetHeight}px`);
    });
    ro.observe(nav);
    return () => ro.disconnect();
  }, []);

  /* The deck announces which section is on stage — nav highlights follow
     it (and it doubles as the "scrolled" compact style everywhere but home). */
  useEffect(() => {
    const onActive = (e) => {
      const id = e?.detail?.id;
      if (!id) return;
      setActiveLink(id);
      setScrolled(id !== 'home');
    };
    window.addEventListener("pq:deck-active", onActive);

    const onScroll = () => setScrolled(window.scrollY > 50 || activeLink !== 'home');
    window.addEventListener("scroll", onScroll);

    return () => {
      window.removeEventListener("pq:deck-active", onActive);
      window.removeEventListener("scroll", onScroll);
    };
  }, [activeLink]);

  const jump = (id) => {
    close();
    setActiveLink(id);
    goToSection(id);
  };

  return (
    <Navbar
      expand="lg"
      className={[scrolled && "scrolled", expanded && "pq-menu-open"].filter(Boolean).join(" ")}
      ref={navRef}
      expanded={expanded}
      onToggle={setExpanded}
    >
      <Container>
        <Navbar.Brand as="button" onClick={() => jump('home')} aria-label="Rudra Joshi — home">
          <Logo />
        </Navbar.Brand>
        <Navbar.Toggle aria-controls="basic-navbar-nav" aria-expanded={expanded}>
          <span className="navbar-toggler-icon"></span>
        </Navbar.Toggle>
        <Navbar.Collapse id="basic-navbar-nav">
          <Nav className="ms-auto">
            {LINKS.map((l) => (
              <Nav.Link
                key={l.id}
                as="button"
                className={activeLink === l.id ? 'active navbar-link navbar-btn-link' : 'navbar-link navbar-btn-link'}
                onClick={() => jump(l.id)}
              >
                {l.label}
              </Nav.Link>
            ))}
            <Nav.Link
              as="button"
              className="navbar-link navbar-btn-link"
              onClick={() => {
                close();
                openAskAI();
              }}
            >
              Ask AI
            </Nav.Link>
          </Nav>
          <span className="navbar-text">
            <div className="social-icon">
              <a href="https://linkedin.com/in/rudrajoshi-ai" target="_blank" rel="noreferrer" onClick={close}><img src={navIcon1} alt="LinkedIn" /></a>
              <a href="https://github.com/RudraJoshi25" target="_blank" rel="noreferrer" onClick={close}><img src={navIconGithub} alt="GitHub" /></a>
              <a href={`mailto:${CONTACT_EMAIL}`} onClick={close}><img src={navIconMail} alt="Email" /></a>
            </div>
            <button className="vvd" onClick={() => jump('connect')}><span>Let's Connect</span></button>
          </span>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  )
}
