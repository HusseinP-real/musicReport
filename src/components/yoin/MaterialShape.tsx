import React from 'react';
import { MATERIAL_SHAPES, type MaterialShapeName } from '@/design/shapes';

interface MaterialShapeProps {
  shape: MaterialShapeName;
  size?: number;
  className?: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  children?: React.ReactNode;
}

/**
 * Renders one of Yoin's 15 Material 3 Expressive decorative SVG shapes (`viewBox="0 0 1 1"`).
 */
export function MaterialShape({
  shape,
  size = 48,
  className = '',
  fill = 'currentColor',
  stroke,
  strokeWidth,
  children,
}: MaterialShapeProps) {
  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 1 1"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="absolute inset-0 h-full w-full"
        style={{
          fill,
          stroke: stroke ?? 'none',
          strokeWidth: strokeWidth ?? 0,
        }}
      >
        <path d={MATERIAL_SHAPES[shape]} vectorEffect="non-scaling-stroke" />
      </svg>
      {children ? <div className="relative z-10 flex items-center justify-center">{children}</div> : null}
    </div>
  );
}

interface ShapeBadgeProps {
  shape?: MaterialShapeName;
  size?: number;
  bgColor?: string;
  fgColor?: string;
  children?: React.ReactNode;
  className?: string;
}

export function ShapeBadge({
  shape = 'Cookie12Sided',
  size = 56,
  bgColor = 'var(--primaryContainer)',
  fgColor = 'var(--onPrimaryContainer)',
  children,
  className = '',
}: ShapeBadgeProps) {
  return (
    <MaterialShape shape={shape} size={size} fill={bgColor} className={className}>
      <span style={{ color: fgColor }}>{children}</span>
    </MaterialShape>
  );
}
