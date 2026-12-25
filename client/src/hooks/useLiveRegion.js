import { useCallback, useState } from 'react';

export function useLiveRegion() {
  const [announcement, setAnnouncement] = useState('');

  const announce = useCallback((message) => {
    // Clear first so identical consecutive announcements still trigger screen readers
    setAnnouncement('');
    requestAnimationFrame(() => {
      setAnnouncement(message);
    });
  }, []);

  return { announcement, announce };
}
