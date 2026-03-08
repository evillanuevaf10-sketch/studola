import { useEffect } from "react";

/**
 * Sets document.title for the current page.
 * Appends " · Medola" automatically unless `raw` is true.
 */
export function usePageTitle(title: string, raw = false) {
  useEffect(() => {
    document.title = raw ? title : `${title} · Medola`;
    return () => {
      document.title = "Medola";
    };
  }, [title, raw]);
}
