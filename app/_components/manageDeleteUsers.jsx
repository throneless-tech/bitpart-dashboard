"use client";
import { Trans } from "@lingui/react/macro";

import { useEffect, useState } from "react";

import { List, Spinner, Text } from "@chakra-ui/react";

import {
  adminDeleteUsers,
  adminPreviewDeleteUsers,
} from "@/app/_actions/admin";
import { Button } from "@/app/_components/ui/button";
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

export default function DeleteUsersDialog({ onClose, userIds }) {
  const [preview, setPreview] = useState(null);
  const [pending, setPending] = useState(false);
  const [results, setResults] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    adminPreviewDeleteUsers(userIds).then((loaded) =>
      setPreview(loaded.users ?? []),
    );
  }, [userIds]);

  const deletable = preview?.filter((user) => !user.refused) ?? [];

  const confirm = async () => {
    setPending(true);
    try {
      const outcome = await adminDeleteUsers(deletable.map((user) => user.id));
      if (outcome.error) setError(outcome.error);
      else setResults(outcome.results);
    } finally {
      setPending(false);
    }
  };

  return (
    <DialogRoot
      onOpenChange={(e) => !e.open && onClose(!!results)}
      open
      size="md"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            <Trans>Delete users</Trans>
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody>
          {!preview ? (
            <Spinner />
          ) : results ? (
            <List.Root gap={1}>
              {results.map((result) => (
                <List.Item fontSize="sm" key={result.id}>
                  <Text as="span" className={geistMono.className}>
                    {result.username}
                  </Text>
                  :{" "}
                  {result.ok
                    ? `deleted, with ${result.botsDeleted} bots`
                    : result.error}
                </List.Item>
              ))}
            </List.Root>
          ) : (
            <>
              <Text fontSize="sm">
                <Trans>
                  These users and all their bots will be deleted. Their bots are
                  deleted from bitpart too, and this can&apos;t be undone.
                </Trans>
              </Text>
              <List.Root gap={1} marginTop={3}>
                {preview.map((user) => (
                  <List.Item fontSize="sm" key={user.id}>
                    <Text as="span" className={geistMono.className}>
                      {user.username}
                    </Text>
                    : {user.refused ?? `${user.bots} bots`}
                  </List.Item>
                ))}
              </List.Root>
              {error ? (
                <Text color="red.500" fontSize="sm" marginTop={3}>
                  {error}
                </Text>
              ) : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          {results ? (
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
                colorPalette="red"
                disabled={pending || !deletable.length}
                onClick={confirm}
                size="sm"
              >
                {pending ? "Deleting…" : `Delete ${deletable.length} users`}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
