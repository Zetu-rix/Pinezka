import { createRoot } from 'react-dom/client';
import Pinezka from './components/pinezka/pinezka';
createRoot(document.getElementById('root')!).render(<Pinezka account={<span title="Podgląd interfejsu" />} />);
