// PROTOTYPE - NOT FOR PRODUCTION
import { createRoot } from 'react-dom/client';
import { TitleScreen } from './components/ui/TitleScreen.tsx';
import './style.css';
import { startAccount } from './store/accountStore.ts';
import { firebaseCloud } from './systems/cloud.ts';
import { startPersistence } from './systems/persistence.ts';

startPersistence();
startAccount(firebaseCloud(import.meta.env));

createRoot(document.getElementById('root')!).render(<TitleScreen />);
