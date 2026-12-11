/**
 * The 3aqdak mark: a contract page with one line swept by a highlighter, the product in one glyph.
 * `animate` plays the swipe once (logo intro); the static form is the same drawing.
 */
export function Logo({ size = 40, animate = false }: { size?: number; animate?: boolean }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" className={animate ? "logo-anim" : undefined}>
      <rect width="48" height="48" rx="13" fill="#17365a" />
      <path d="M15.5 8.5h12.2l8.8 8.8v20.2a3 3 0 0 1-3 3h-18a3 3 0 0 1-3-3v-26a3 3 0 0 1 3-3z" fill="#fcfcf9" />
      <path d="M27.7 8.5v6.3a2.5 2.5 0 0 0 2.5 2.5h6.3z" fill="#cbd5df" />
      <rect x="16.5" y="21" width="15" height="1.9" rx=".95" fill="#a3adb8" />
      <path className="logo-hl" d="M11.2 26.1 38.6 25.3 38.9 31.1 11.4 31.7z" fill="#7eede0" />
      <rect x="16.5" y="27.6" width="15" height="1.9" rx=".95" fill="#16212e" />
      <rect x="20.5" y="34.2" width="11" height="1.9" rx=".95" fill="#a3adb8" />
    </svg>
  );
}

/** Mark + Arabic wordmark, with the Latin name beneath. */
export function Wordmark({ lang, animate = false, size = 40 }: { lang: "ar" | "en"; animate?: boolean; size?: number }) {
  return (
    <span className="flex items-center gap-3">
      <Logo size={size} animate={animate} />
      <span className="leading-none">
        <span className="block font-doc text-[1.7rem] font-bold leading-none text-white" lang="ar">عقدك</span>
        <span className="mt-1 block text-[0.7rem] font-medium tracking-[0.18em] text-teal/80" lang="en">3AQDAK</span>
      </span>
    </span>
  );
}
