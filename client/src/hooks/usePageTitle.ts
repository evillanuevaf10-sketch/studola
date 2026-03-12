import { useEffect } from "react";

/**
 * Sets document.title for the current page.
 * Appends " · Studola" automatically unless `raw` is true.
 */
export function usePageTitle(title: string, raw = false) {
  useEffect(() => {
    document.title = raw ? title : `${title} · Studola`;
    return () => {
      document.title = "Studola";
    };
  }, [title, raw]);
}
