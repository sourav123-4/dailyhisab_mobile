import React, { useEffect, useState } from 'react';
import { View } from 'react-native';

/**
 * Shows `children` one frame after the page first appears, keeping `minHeight` free meanwhile.
 * Heavy parts below the top of a page (charts, long lists) then never hold up opening it.
 */
export function Deferred({ children, minHeight = 0 }: { children: React.ReactNode; minHeight?: number }) {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setReady(true), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      if (timer) clearTimeout(timer);
    };
  }, []);
  return ready ? <>{children}</> : <View style={{ minHeight }} />;
}
