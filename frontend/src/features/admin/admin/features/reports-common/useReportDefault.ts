import { useEffect, useState } from "react";

export function useReportDefault<T>(draft: T | undefined, suggested: T | undefined) {
  const [value, setValue] = useState<T | undefined>(() => draft ?? suggested);
  useEffect(() => {
    if (suggested !== undefined) setValue((current) => current ?? suggested);
  }, [suggested]);
  return [value, setValue] as const;
}
