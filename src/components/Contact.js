import { useRef } from "react";
import { Container, Row, Col } from "react-bootstrap";
import contactImg from "../assets/img/contact-img.svg";
import { gsap, useSectionReveal } from "../lib/motion";
import { Tether } from "./Tether";
import { CONTACT_EMAIL } from "../siteConfig";

export const Contact = () => {
  const rootRef = useRef(null);

  /* Desktop slides the two columns in from the sides; stacked on a phone,
     a sideways slide would overflow the page, so it rises instead. */
  useSectionReveal(rootRef, "connect", (deckMode) => {
    const from = (dx) => (deckMode ? { x: dx, opacity: 0 } : { y: 40, opacity: 0 });
    return gsap
      .timeline({ defaults: { duration: 0.7, ease: "power3.out" } })
      .from(".pq-contact-img", from(-60))
      .from(".pq-contact-form", from(60), 0);
  });

  return (
    <section className="contact" id="connect" ref={rootRef}>
      {/* The astronaut's cable, arriving — closes the thread that starts
          in the hero and runs down through the deck. */}
      <Tether variant="arrive" />
      <Container>
        <Row className="align-items-center">
          <Col size={12} md={6}>
            <img className="pq-contact-img" src={contactImg} alt="" aria-hidden="true"/>
          </Col>
          <Col size={12} md={6}>
            <div className="pq-contact-form">
              <h2>Get In Touch</h2>
              <p>The fastest way to reach me is email: {CONTACT_EMAIL}</p>
              <a className="pq-email-btn" href={`mailto:${CONTACT_EMAIL}`} data-cursor="link">
                <span>Email me</span>
              </a>
            </div>
          </Col>
        </Row>
      </Container>
    </section>
  )
}
