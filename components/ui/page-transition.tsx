"use client";

import { motion, type HTMLMotionProps, type Variants } from "framer-motion";
import type { ReactNode } from "react";

const ease: [number, number, number, number] = [0.2, 0.8, 0.2, 1];

export const pageVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.3, staggerChildren: 0.07 } },
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease } },
};

export function MotionSection({ children, className, ...props }: HTMLMotionProps<"section"> & { children: ReactNode }) {
  return (
    <motion.section initial="hidden" animate="visible" variants={pageVariants} className={className} {...props}>
      {children}
    </motion.section>
  );
}

export function MotionBlock({
  children,
  className,
  variants = itemVariants,
  ...props
}: HTMLMotionProps<"div"> & { children: ReactNode }) {
  return (
    <motion.div variants={variants} className={className} {...props}>
      {children}
    </motion.div>
  );
}
