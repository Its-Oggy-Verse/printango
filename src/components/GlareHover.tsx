import React from 'react';

interface GlareHoverProps {
  children: React.ReactNode;
  className?: string;
  glareColor?: string;
  style?: React.CSSProperties;
}

/**
 * Glossy specular glare sweep container (React Bits GlareHover pattern).
 */
export const GlareHover: React.FC<GlareHoverProps> = ({
  children,
  className = '',
  glareColor = 'rgba(255, 255, 255, 0.42)',
  style,
}) => {
  return (
    <div
      className={`pt-glare-box ${className}`.trim()}
      style={{ '--glare-color': glareColor, ...style } as React.CSSProperties}
    >
      {children}
      <span className="pt-glare-sweep" aria-hidden="true" />
    </div>
  );
};

export default GlareHover;
