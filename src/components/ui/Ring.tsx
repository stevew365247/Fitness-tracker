import { useEffect, useRef, useState } from 'react';

interface RingProps {
  /** 0–1. */
  progress: number;
  size?: number;
  stroke?: number;
  /** Degrees of the circle the arc spans. 360 = closed ring. */
  sweep?: number;
  color?: string;
  trackColor?: string;
  children?: React.ReactNode;
  className?: string;
  /** Announce the value to screen readers. */
  label?: string;
}

/**
 * A progress meter. The unfilled track is a lighter step of the same hue, so
 * the state reads across the whole arc rather than only where it is filled.
 */
export function Ring({
  progress,
  size = 200,
  stroke = 10,
  sweep = 360,
  color = 'var(--color-champagne)',
  trackColor = 'rgba(201, 169, 97, 0.11)',
  children,
  className,
  label,
}: RingProps) {
  const clamped = Math.max(0, Math.min(1, Number.isFinite(progress) ? progress : 0));
  const [shown, setShown] = useState(0);
  const mounted = useRef(false);

  // Animate on mount and whenever the value changes.
  useEffect(() => {
    if (!mounted.current) {
      mounted.current = true;
      const id = requestAnimationFrame(() => setShown(clamped));
      return () => cancelAnimationFrame(id);
    }
    setShown(clamped);
  }, [clamped]);

  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const arcLength = circumference * (sweep / 360);
  const rotation = sweep === 360 ? -90 : 90 + (360 - sweep) / 2;

  return (
    <div className={`relative grid place-items-center ${className ?? ''}`} style={{ width: size, height: size }}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="absolute inset-0"
        style={{ transform: `rotate(${rotation}deg)` }}
        role={label ? 'img' : undefined}
        aria-label={label}
        aria-hidden={label ? undefined : true}
      >
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={trackColor}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
        />
        {shown > 0.001 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={`${arcLength * shown} ${circumference}`}
            style={{ transition: 'stroke-dasharray 900ms var(--ease-out)' }}
          />
        )}
      </svg>
      <div className="relative z-10 grid place-items-center text-center">{children}</div>
    </div>
  );
}
