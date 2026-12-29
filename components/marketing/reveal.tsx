"use client";

import { LazyMotion, MotionConfig, domAnimation } from "framer-motion";
import * as m from "framer-motion/m";
import type { ReactNode } from "react";

/** A short settle for the hero card. The content is visible without JavaScript. */
export function Settle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <LazyMotion features={domAnimation} strict>
      <MotionConfig reducedMotion="user">
        <m.div className={className} initial={{ y: 16 }} animate={{ y: 0 }} transition={{ duration: 0.5, ease: [0.2, 0.7, 0.2, 1] }}>{children}</m.div>
      </MotionConfig>
    </LazyMotion>
  );
}
