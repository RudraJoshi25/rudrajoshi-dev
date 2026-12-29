import { Component, type ReactNode } from 'react';
/** A crash in one section leaves the rest of the page standing, and the link to it still lands. */
export default class Boundary extends Component<{ id: string; children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <section className="section" id={this.props.id}><p>This part of the page broke. Reloading usually fixes it.</p></section> : this.props.children; }
}
