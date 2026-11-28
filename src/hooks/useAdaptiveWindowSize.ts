import { useEffect, useState } from 'react';

export interface ViewportSize {
  width: number;
  height: number;
}

export type ScreenProfile = 'Mobile' | 'Tablet' | 'Laptop' | 'Desktop' | 'Ultrawide';

export interface AdaptiveFrame {
  width: number;
  height: number;
  maxWidth: number;
  maxHeight: number;
  screenProfile: ScreenProfile;
}

function readViewport(): ViewportSize {
  if (typeof window === 'undefined') {
    return { width: 1280, height: 800 };
  }
  const width = Math.round(window.visualViewport?.width ?? window.innerWidth);
  const height = Math.round(window.visualViewport?.height ?? window.innerHeight);
  return { width, height };
}

function getScreenProfile(width: number): ScreenProfile {
  if (width < 640) return 'Mobile';
  if (width < 1024) return 'Tablet';
  if (width < 1440) return 'Laptop';
  if (width < 1800) return 'Desktop';
  return 'Ultrawide';
}

export function useAdaptiveWindowSize() {
  const [viewport, setViewport] = useState<ViewportSize>(() => readViewport());

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setViewport(readViewport());
    };
    window.addEventListener('resize', handleResize);
    window.visualViewport?.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, []);

  const screenProfile = getScreenProfile(viewport.width);

  /**
   * Computes an auto-fitted workspace window frame proportional to the current screen size
   * when the user minimizes the full-screen workspace shell.
   */
  const getMinimizedWorkspaceFrame = (): AdaptiveFrame => {
    const { width: vw, height: vh } = viewport;

    if (vw < 768) {
      return {
        width: Math.max(320, vw - 16),
        height: Math.max(460, vh - 16),
        maxWidth: vw - 16,
        maxHeight: vh - 16,
        screenProfile,
      };
    }

    if (vw < 1024) {
      const width = Math.max(680, Math.round(vw * 0.94));
      const height = Math.max(540, Math.round(vh * 0.9));
      return { width, height, maxWidth: vw - 24, maxHeight: vh - 24, screenProfile };
    }

    if (vw < 1440) {
      const width = Math.min(Math.round(vw * 0.88), 1140);
      const height = Math.min(Math.round(vh * 0.86), 760);
      return { width, height, maxWidth: vw - 32, maxHeight: vh - 32, screenProfile };
    }

    if (vw < 1800) {
      const width = Math.min(Math.round(vw * 0.82), 1280);
      const height = Math.min(Math.round(vh * 0.84), 820);
      return { width, height, maxWidth: vw - 48, maxHeight: vh - 48, screenProfile };
    }

    const width = Math.min(Math.round(vw * 0.74), 1400);
    const height = Math.min(Math.round(vh * 0.82), 880);
    return { width, height, maxWidth: vw - 64, maxHeight: vh - 64, screenProfile };
  };

  /**
   * Computes an auto-fitted compact floating dock size for minimized modals
   * (Compose window, Profile Settings window) based on live screen dimensions.
   */
  const getMinimizedFloatingWidth = (): number => {
    const vw = viewport.width;
    if (vw < 640) return Math.max(280, vw - 24);
    if (vw < 1024) return Math.min(Math.round(vw * 0.54), 400);
    if (vw < 1440) return Math.min(Math.round(vw * 0.34), 420);
    return Math.min(Math.round(vw * 0.28), 460);
  };

  /**
   * Computes responsive normal/expanded dimensions for floating compose/settings dialogs.
   */
  const getComposeFrame = (expanded: boolean): { width: number; height: number } => {
    const { width: vw, height: vh } = viewport;
    if (expanded) {
      return {
        width: Math.min(vw - 32, Math.max(640, Math.round(vw * 0.72)), 980),
        height: Math.min(vh - 40, Math.max(520, Math.round(vh * 0.86)), 860),
      };
    }
    return {
      width: Math.min(vw - 24, vw < 640 ? vw - 24 : Math.max(520, Math.round(vw * 0.48)), 680),
      height: Math.min(vh - 32, Math.max(460, Math.round(vh * 0.76)), 660),
    };
  };

  return {
    viewport,
    screenProfile,
    getMinimizedWorkspaceFrame,
    getMinimizedFloatingWidth,
    getComposeFrame,
  };
}
