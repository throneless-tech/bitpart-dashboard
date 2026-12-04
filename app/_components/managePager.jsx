"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

import { Stack, Text } from "@chakra-ui/react";

import { Button } from "@/app/_components/ui/button";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import { useParamUpdater } from "@/app/_components/manageParams";
import { DEFAULT_PAGE_SIZE, PAGE_SIZES } from "@/app/_lib/paging";

const STORAGE_KEY = "manage.pageSize";

export default function Pager({
  page,
  pages,
  total,
  size = DEFAULT_PAGE_SIZE,
}) {
  const { t } = useLingui();

  const update = useParamUpdater();
  const searchParams = useSearchParams();

  useEffect(() => {
    if (searchParams.get("size")) return;
    const saved = Number(window.localStorage.getItem(STORAGE_KEY));
    if (PAGE_SIZES.includes(saved) && saved !== size) {
      update({ size: saved });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const changeSize = (value) => {
    window.localStorage.setItem(STORAGE_KEY, value);
    update({ size: value });
  };

  return (
    <Stack
      alignItems="center"
      direction="row"
      gap={4}
      marginTop={4}
      wrap="wrap"
    >
      <Button
        color="fg"
        disabled={page <= 1}
        onClick={() => update({ page: page - 1 }, { keepPage: true })}
        size="sm"
        variant="outline"
      >
        <Trans>Previous</Trans>
      </Button>
      <Text fontSize="sm">
        <Trans>
          Page {page} of {pages} ({total} total)
        </Trans>
      </Text>
      <Button
        color="fg"
        disabled={page >= pages}
        onClick={() => update({ page: page + 1 }, { keepPage: true })}
        size="sm"
        variant="outline"
      >
        <Trans>Next</Trans>
      </Button>
      <NativeSelectRoot size="sm" width="32">
        <NativeSelectField
          aria-label={t`Rows per page`}
          onChange={(e) => changeSize(e.target.value)}
          value={String(size)}
        >
          {PAGE_SIZES.map((option) => (
            <option key={option} value={option}>
              <Trans>{option} per page</Trans>
            </option>
          ))}
        </NativeSelectField>
      </NativeSelectRoot>
    </Stack>
  );
}
