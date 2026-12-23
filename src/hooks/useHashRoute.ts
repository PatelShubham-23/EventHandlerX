import { useEffect, useState } from 'react';

function readHash(): string {
  return window.location.hash.replace(/^#/, '');
}

export function useHashRoute(): string {
  const [route, setRoute] = useState<string>(readHash);

  useEffect(() => {
    const onChange = () => {
      setRoute(readHash());
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  return route;
}

export function navigateTo(path: string) {
  window.location.hash = path;
}
