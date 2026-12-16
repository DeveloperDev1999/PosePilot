"use client";

import { AnimatePresence, motion } from "framer-motion";
import Link, { type LinkProps } from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { flushSync } from "react-dom";
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";

type NavigationLoaderContextValue = {
  isLoading: boolean;
  startLoading: (label?: string) => void;
  stopLoading: () => void;
  navigate: (href: string, label?: string) => void;
};

const NavigationLoaderContext = createContext<NavigationLoaderContextValue | null>(null);

export function NavigationLoaderProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [label, setLabel] = useState("Opening next screen");
  const startedAtRef = useRef(0);

  useEffect(() => {
    if (!isLoading) {
      return;
    }

    const elapsed = Date.now() - startedAtRef.current;
    const remaining = Math.max(700 - elapsed, 0);

    const timeout = window.setTimeout(() => {
      setIsLoading(false);
    }, remaining);

    return () => window.clearTimeout(timeout);
  }, [isLoading, pathname]);

  const value = useMemo<NavigationLoaderContextValue>(
    () => ({
      isLoading,
      startLoading(nextLabel = "Opening next screen") {
        startedAtRef.current = Date.now();
        setLabel(nextLabel);
        setIsLoading(true);
      },
      stopLoading() {
        setIsLoading(false);
      },
      navigate(href: string, nextLabel = "Opening next screen") {
        startedAtRef.current = Date.now();
        flushSync(() => {
          setLabel(nextLabel);
          setIsLoading(true);
        });
        router.push(href);
      },
    }),
    [isLoading, router]
  );

  return (
    <NavigationLoaderContext.Provider value={value}>
      {children}
      <AnimatePresence>
        {isLoading ? (
          <motion.div
            key="loader"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 top-0 z-[9999]"
          >
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 0.85 }}
              transition={{ duration: 1.6, ease: [0.1, 0.7, 0.2, 1] }}
              className="h-[3px] origin-left bg-signal"
            />
            <span className="label absolute right-3 top-2 bg-ink px-2 py-1 text-paper">{label}</span>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </NavigationLoaderContext.Provider>
  );
}

export function useNavigationLoader() {
  const context = useContext(NavigationLoaderContext);

  if (!context) {
    throw new Error("useNavigationLoader must be used within NavigationLoaderProvider.");
  }

  return context;
}

type NavigationLinkProps = LinkProps &
  Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & {
    children: ReactNode;
    loadingLabel?: string;
  };

export function NavigationLink({
  href,
  onClick,
  loadingLabel,
  children,
  ...props
}: NavigationLinkProps) {
  const pathname = usePathname();
  const { isLoading, startLoading } = useNavigationLoader();

  const hrefValue = typeof href === "string" ? href : href.pathname ?? "";

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(event);

    if (
      isLoading ||
      event.defaultPrevented ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      props.target === "_blank"
    ) {
      return;
    }

    if (hrefValue && hrefValue !== pathname) {
      startLoading(loadingLabel);
    }
  };

  return (
    <Link
      href={href}
      onClick={handleClick}
      aria-disabled={isLoading}
      {...props}
    >
      {children}
    </Link>
  );
}
