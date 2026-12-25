import { useCallback, useEffect, useState } from 'react';
import SiteIntro from './intro/SiteIntro';
import HomePage from './pages/HomePage';

function isHomeHash(): boolean {
  if (typeof window === 'undefined') return false;
  return window.location.hash === '#home';
}

export function App() {
  const [showIntro, setShowIntro] = useState<boolean>(() => !isHomeHash());

  useEffect(() => {
    const onHashChange = () => {
      if (window.location.hash === '#home') {
        setShowIntro(false);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setShowIntro(false);
  }, []);

  const handleReplayIntro = useCallback(() => {
    if (window.location.hash === '#home') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    window.scrollTo({ top: 0, behavior: 'auto' });
    setShowIntro(true);
  }, []);

  return (
    <>
      <HomePage onReplayIntro={handleReplayIntro} introActive={showIntro} />
      {showIntro && <SiteIntro onComplete={handleIntroComplete} />}
    </>
  );
}

export default App;
