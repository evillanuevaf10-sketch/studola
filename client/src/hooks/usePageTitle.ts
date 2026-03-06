import { useEffect } from "react";

/**
 * Sets document.title for the current page.
 * Appends " · MedPass" automatically unless `raw` is true.
 */
export function usePageTitle(title: string, raw = false) {
  useEffect(() => {
    document.title = raw ? title : `${title} · MedPass`;
    return () => {
      document.title = "MedPass";
    };
  }, [title, raw]);
}
