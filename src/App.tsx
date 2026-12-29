import Nav from './sections/Nav';
import Hero from './sections/Hero';
import Work from './sections/Work';
import Path from './sections/Path';
import Stack from './sections/Stack';
import Human from './sections/Human';
import Ask from './chat/Ask';
import Talk from './sections/Talk';
import Boundary from './lib/Boundary';

const parts = { top: Hero, work: Work, path: Path, stack: Stack, human: Human, ask: Ask, talk: Talk };

export default function App() {
  return <><Nav /><main>{Object.entries(parts).map(([id, Part]) => <Boundary id={id} key={id}><Part /></Boundary>)}</main></>;
}
