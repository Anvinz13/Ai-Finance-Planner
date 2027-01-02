import React from 'react';
import Svg, { Path, Rect } from 'react-native-svg';
import { useTheme } from '../theme/ThemeContext';

export function AppLogo({ size = 28 }: { size?: number }) {
  const { palette } = useTheme();
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36" fill="none">
      <Rect width={36} height={36} rx={10} fill={palette.primary} />
      <Path
        d="M10 24.5V18.5M18 24.5V13.5M26 24.5V10.5"
        stroke={palette.onPrimary}
        strokeWidth={2.8}
        strokeLinecap="round"
      />
      <Path
        d="M9 13.5L17.5 9L26.5 7.5"
        stroke={palette.secondarySoft}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
