"use client";
import { Trans } from "@lingui/react/macro";

import { useState } from "react";

import { List, Text } from "@chakra-ui/react";

import { Button } from "@/app/_components/ui/button";
import { Checkbox } from "@/app/_components/ui/checkbox";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import { geistMono } from "@/app/fonts";

export const useSelection = (pageIds) => {
  const [selected, setSelected] = useState([]);
  const allOnPage =
    pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  return {
    selected,
    clear: () => setSelected([]),
    remove: (ids) =>
      setSelected((current) => current.filter((id) => !ids.includes(id))),
    allOnPage,
    toggle: (id, on) =>
      setSelected((current) =>
        on ? [...new Set([...current, id])] : current.filter((x) => x !== id),
      ),
    togglePage: (on) =>
      setSelected((current) =>
        on
          ? [...new Set([...current, ...pageIds])]
          : current.filter((id) => !pageIds.includes(id)),
      ),
  };
};

export const SelectCell = ({ checked, label, onChange }) => (
  <Checkbox
    aria-label={label}
    checked={checked}
    onCheckedChange={(e) => onChange(!!e.checked)}
  />
);

export default function BulkDialog({
  title,
  description,
  items,
  confirmLabel,
  destructive = false,
  run,
  onClose,
  children,
  ready = true,
}) {
  const [pending, setPending] = useState(false);
  const [outcome, setOutcome] = useState(null);

  const confirm = async () => {
    setPending(true);
    try {
      setOutcome(await run());
    } finally {
      setPending(false);
    }
  };

  const done = outcome && !outcome.error;

  return (
    <DialogRoot onOpenChange={(e) => !e.open && onClose(!!done)} open size="md">
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>{title}</DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody>
          {done ? (
            outcome.results ? (
              <List.Root gap={1}>
                {outcome.results.map((result) => (
                  <List.Item fontSize="sm" key={result.id}>
                    <Text as="span" className={geistMono.className}>
                      {result.label}
                    </Text>
                    : {result.ok ? "done" : result.error}
                  </List.Item>
                ))}
              </List.Root>
            ) : (
              <Text color="green.600" fontSize="sm">
                {outcome.success}
              </Text>
            )
          ) : (
            <>
              <Text fontSize="sm">{description}</Text>
              <List.Root gap={1} marginTop={3}>
                {items.map((item) => (
                  <List.Item
                    className={geistMono.className}
                    fontSize="sm"
                    key={item.id}
                  >
                    {item.label}
                  </List.Item>
                ))}
              </List.Root>
              {children}
              {outcome?.error ? (
                <Text color="red.500" fontSize="sm" marginTop={3}>
                  {outcome.error}
                </Text>
              ) : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          {done ? (
            <Button
              color="fg"
              onClick={() => onClose(true)}
              size="sm"
              variant="outline"
            >
              <Trans>Close</Trans>
            </Button>
          ) : (
            <>
              <Button
                color="fg"
                onClick={() => onClose(false)}
                size="sm"
                variant="outline"
              >
                <Trans>Cancel</Trans>
              </Button>
              <Button
                color="white"
                colorPalette={destructive ? "red" : "purple"}
                disabled={pending || !ready}
                onClick={confirm}
                size="sm"
              >
                {pending ? "Working…" : confirmLabel}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
