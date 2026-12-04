"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

export const useParamUpdater = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (changes, { keepPage = false } = {}) => {
    const next = new URLSearchParams(searchParams.toString());

    for (const [key, value] of Object.entries(changes)) {
      if (value === "" || value === null || value === undefined) {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    }

    if (!keepPage) next.delete("page");

    router.push(`${pathname}?${next.toString()}`);
  };
};
