import React, { createContext, useContext, useState } from 'react';

// ─────────────────────────────────────────────────────────────────────────────
// Theme token definitions
// ─────────────────────────────────────────────────────────────────────────────

export const dark = {
  mode: 'dark',
  bg:          '#080A12',
  glass:       'rgba(255, 255, 255, 0.07)',
  glassBorder: 'rgba(255, 255, 255, 0.11)',
  accent:      '#3B82F6',
  accentGlow:  '#60A5FA',
  accentGlassBg:  'rgba(59, 130, 246, 0.20)',
  accentGlassBorder: 'rgba(96, 165, 250, 0.30)',
  danger:      '#EF4444',
  dangerGlass: 'rgba(239, 68, 68, 0.12)',
  dangerBorder:'rgba(239, 68, 68, 0.30)',
  dangerGlow:  'rgba(239, 68, 68, 0.08)',
  text:        '#F1F5F9',
  textDim:     'rgba(255, 255, 255, 0.40)',
  textMuted:   'rgba(255, 255, 255, 0.20)',
  statusBar:   'light-content',
  segmentActive: 'rgba(59, 130, 246, 0.20)',
  segmentText:   'rgba(255, 255, 255, 0.35)',
  segmentTextActive: '#93C5FD',
  segmentSub:    'rgba(255, 255, 255, 0.20)',
  segmentSubActive: 'rgba(147, 197, 253, 0.60)',
  divider:     'rgba(255, 255, 255, 0.11)',
  green:       '#4ADE80',
  yellow:      'rgba(234, 179, 8, 0.20)',
  yellowBorder:'rgba(234, 179, 8, 0.30)',
};

export const light = {
  mode: 'light',
  bg:          '#F0F4F8',
  glass:       'rgba(255, 255, 255, 0.65)',
  glassBorder: 'rgba(0, 0, 0, 0.08)',
  accent:      '#2563EB',
  accentGlow:  '#3B82F6',
  accentGlassBg:  'rgba(37, 99, 235, 0.12)',
  accentGlassBorder: 'rgba(59, 130, 246, 0.30)',
  danger:      '#DC2626',
  dangerGlass: 'rgba(220, 38, 38, 0.08)',
  dangerBorder:'rgba(220, 38, 38, 0.25)',
  dangerGlow:  'rgba(220, 38, 38, 0.06)',
  text:        '#0F172A',
  textDim:     'rgba(15, 23, 42, 0.50)',
  textMuted:   'rgba(15, 23, 42, 0.30)',
  statusBar:   'dark-content',
  segmentActive: 'rgba(37, 99, 235, 0.14)',
  segmentText:   'rgba(15, 23, 42, 0.40)',
  segmentTextActive: '#1D4ED8',
  segmentSub:    'rgba(15, 23, 42, 0.28)',
  segmentSubActive: 'rgba(29, 78, 216, 0.70)',
  divider:     'rgba(0, 0, 0, 0.08)',
  green:       '#16A34A',
  yellow:      'rgba(161, 98, 7, 0.12)',
  yellowBorder:'rgba(161, 98, 7, 0.25)',
};

// ─────────────────────────────────────────────────────────────────────────────
// Context
// ─────────────────────────────────────────────────────────────────────────────

const ThemeContext = createContext({
  theme: dark,
  isDark: true,
  toggleTheme: () => {},
});

export function ThemeProvider({ children }) {
  const [isDark, setIsDark] = useState(true);
  const theme = isDark ? dark : light;
  const toggleTheme = () => setIsDark((v) => !v);

  return (
    <ThemeContext.Provider value={{ theme, isDark, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
