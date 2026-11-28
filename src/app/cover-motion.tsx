"use client";

import { useEffect, useRef, type ReactNode } from "react";

/** Only this cover needs the scrolling runtime. Its first frame is ordinary HTML. */
export function CoverMotion({ children }: { children: ReactNode }) {
  const cover = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = cover.current;
    const preference = matchMedia("(prefers-reduced-motion: no-preference)");
    if (!element) return;
    let revision = 0;
    let reset: (() => void) | undefined;
    const animate = async () => {
      const current = ++revision;
      reset?.();
      reset = undefined;
      if (!preference.matches) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([
        import("gsap"),
        import("gsap/ScrollTrigger"),
      ]);
      if (current !== revision) return;
      gsap.registerPlugin(ScrollTrigger);
      const scene = gsap.context(() => {
        gsap.fromTo(
          ".cover-photograph",
          { yPercent: 0 },
          {
            yPercent: 8,
            ease: "none",
            scrollTrigger: {
              trigger: element,
              start: "top top",
              end: "bottom top",
              scrub: 0.35,
            },
          },
        );
        gsap.from(".cover-title span", {
          y: 12,
          stagger: 0.055,
          duration: 0.35,
          ease: "power2.out",
          clearProps: "transform",
        });
      }, element);
      reset = () => scene.revert();
    };
    const update = () => {
      void animate().catch(() => {
        /* The static cover remains usable. */
      });
    };
    update();
    preference.addEventListener("change", update);
    return () => {
      ++revision;
      preference.removeEventListener("change", update);
      reset?.();
    };
  }, []);
  return (
    <section className="home-hero" aria-labelledby="home-headline" ref={cover}>
      {children}
    </section>
  );
}
