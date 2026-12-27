// PROTOTYPE - NOT FOR PRODUCTION
import { createRoot } from 'react-dom/client';
import { App } from './App.tsx';
import './style.css';
import { startClock } from './systems/gameClock.ts';
import { startPersistence } from './systems/persistence.ts';

startPersistence();
startClock();

createRoot(document.getElementById('root')!).render(<App />);
