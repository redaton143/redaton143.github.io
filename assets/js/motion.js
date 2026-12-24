const reduced = matchMedia('(prefers-reduced-motion: reduce)');

export const calm = () => reduced.matches;
