import { useId } from 'react';

/** Check que se dibuja: se descubre de izquierda a derecha con `transform`. */
export function SentCheck() {
  const clip = useId();

  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" fill="none" className="size-20 text-primary">
      <clipPath id={clip}>
        <rect
          width="48"
          height="48"
          className="origin-left animate-check-draw [transform-box:fill-box]"
        />
      </clipPath>
      <circle cx="24" cy="24" r="21" stroke="currentColor" strokeWidth="3" />
      <path
        clipPath={`url(#${clip})`}
        d="m14 25 7 7 14-15"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
