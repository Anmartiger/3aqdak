"use client";
import { useEffect, useRef, useState } from "react";

/** The four steps on one line that draws itself when scrolled into view. A real sequence, so it is numbered. */
export function Pipeline({ steps }: { steps: [string, string][] }) {
  const ref = useRef<HTMLOListElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold: 0.35 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <ol ref={ref} className="relative grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
      <span className="absolute inset-x-[12%] top-5 hidden h-px bg-white/10 lg:block" aria-hidden="true">
        <span className={`block h-full origin-right bg-teal transition-transform duration-[1600ms] ease-out rtl:origin-right ltr:origin-left ${seen ? "scale-x-100" : "scale-x-0"}`} />
      </span>
      {steps.map(([title, body], i) => (
        <li key={title} className="relative lg:text-center">
          <span
            className={`relative z-10 grid size-10 place-items-center rounded-full font-doc text-lg font-bold transition-colors duration-500 lg:mx-auto ${seen ? "bg-teal text-desk" : "bg-desk-3 text-teal"}`}
            style={{ transitionDelay: `${i * 400}ms` }}
          >{i + 1}</span>
          <p className="mt-4 text-lg font-semibold text-white">{title}</p>
          <p className="mt-1 text-sm leading-6 text-slate-400 lg:mx-auto lg:max-w-[22ch]">{body}</p>
        </li>
      ))}
    </ol>
  );
}
