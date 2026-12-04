"use client";

import { Stack, Text } from "@chakra-ui/react";

import { Button } from "@/app/_components/ui/button";
import { useParamUpdater } from "@/app/_components/manageParams";

export default function Pager({ page, pages, total }) {
  const update = useParamUpdater();

  return (
    <Stack alignItems="center" direction="row" gap={4} marginTop={4}>
      <Button
        color="fg"
        disabled={page <= 1}
        onClick={() => update({ page: page - 1 }, { keepPage: true })}
        size="sm"
        variant="outline"
      >
        Previous
      </Button>
      <Text fontSize="sm">
        Page {page} of {pages} ({total} total)
      </Text>
      <Button
        color="fg"
        disabled={page >= pages}
        onClick={() => update({ page: page + 1 }, { keepPage: true })}
        size="sm"
        variant="outline"
      >
        Next
      </Button>
    </Stack>
  );
}
