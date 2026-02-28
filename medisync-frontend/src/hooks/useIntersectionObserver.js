import { useState, useEffect, useRef } from 'react';

/**
 * Intersection Observer hook for detecting when an element enters/exits viewport
 * Useful for lazy loading, infinite scroll, and scroll-triggered animations
 * 
 * @param {Object} options - IntersectionObserver options
 * @param {number} options.threshold - Percentage of target visibility (0-1)
 * @param {string} options.root - Root element selector
 * @param {string} options.rootMargin - Margin around root element
 * @returns {[React.RefObject, boolean]} - [ref, isIntersecting]
 */
export const useIntersectionObserver = (options = {}) => {
  const {
    threshold = 0.1,
    root = null,
    rootMargin = '0px',
    freezeOnceVisible = false,
  } = options;

  const [isIntersecting, setIsIntersecting] = useState(false);
  const elementRef = useRef(null);
  const frozen = useRef(false);

  useEffect(() => {
    const element = elementRef.current;
    if (!element) return;

    // If already frozen and visible, don't observe again
    if (frozen.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        const isElementIntersecting = entry.isIntersecting;
        setIsIntersecting(isElementIntersecting);

        if (isElementIntersecting && freezeOnceVisible) {
          frozen.current = true;
          observer.unobserve(element);
        }
      },
      {
        threshold,
        root,
        rootMargin,
      }
    );

    observer.observe(element);

    return () => {
      observer.disconnect();
    };
  }, [threshold, root, rootMargin, freezeOnceVisible]);

  return [elementRef, isIntersecting];
};

/**
 * Simpler hook for triggering animations when element is visible
 * @param {number} threshold - Visibility threshold (0-1)
 * @returns {[React.RefObject, boolean]} - [ref, isVisible]
 */
export const useOnScreen = (threshold = 0.1) => {
  const [ref, isIntersecting] = useIntersectionObserver({
    threshold,
    freezeOnceVisible: true,
  });

  return [ref, isIntersecting];
};
