"use client";

import { useEffect, useRef, type RefObject } from "react";

/**
 * Closes an open popup, popover, or dropdown whenever the user clicks/taps outside
 * the referenced container(s) or presses Escape. Uses capture-phase `pointerdown`
 * so outside clicks work reliably across mouse, touch, and nested stopPropagation handlers.
 */
export function useDismissOnOutside(
  refs: RefObject<HTMLElement | null> | readonly RefObject<HTMLElement | null>[],
  isOpen: boolean,
  onDismiss: () => void,
) {
  const latestRef = useRef({ refs, onDismiss });
  useEffect(() => {
    latestRef.current = { refs, onDismiss };
  });

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      const currentRefs = latestRef.current.refs;
      const refList = Array.isArray(currentRefs) ? currentRefs : [currentRefs];
      const isInside = refList.some((ref) => ref.current?.contains(target));
      if (!isInside) {
        latestRef.current.onDismiss();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        latestRef.current.onDismiss();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown, true);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown, true);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);
}
