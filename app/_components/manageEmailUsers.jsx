"use client";
import { Trans } from "@lingui/react/macro";

import { useEffect, useState } from "react";

import { Field, Input, Stack, Text, Textarea } from "@chakra-ui/react";

import { adminEmailUsers, adminPreviewEmail } from "@/app/_actions/admin";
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

export default function EmailUsersDialog({ onClose, userIds }) {
  const [preview, setPreview] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState(null);
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    adminPreviewEmail(userIds).then(setPreview);
  }, [userIds]);

  const send = async (test) => {
    setPending(true);
    setNotice(null);
    try {
      const result = await adminEmailUsers({ userIds, subject, body, test });
      if (test || result.error) setNotice(result);
      else setSummary(result);
    } finally {
      setPending(false);
    }
  };

  const ready = subject.trim() && body.trim() && !pending;

  return (
    <DialogRoot onOpenChange={(e) => !e.open && onClose()} open size="lg">
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            <Trans>Email selected users</Trans>
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody>
          {summary ? (
            <Text fontSize="sm">
              <Trans>
                Sent {summary.sent}. Failed {summary.failed}. Skipped{" "}
                {summary.skipped} without a confirmed email address.
              </Trans>
            </Text>
          ) : (
            <>
              <Text fontSize="sm">
                {preview
                  ? `${preview.recipients} will get it. ${preview.skipped} will be skipped: they don't have a confirmed email address.`
                  : "Counting recipients…"}
              </Text>
              <Text color="fg.muted" fontSize="sm" marginTop={1}>
                <Trans>
                  Each person gets their own email, starting &quot;Hi
                  username,&quot;.
                </Trans>
              </Text>
              <Field.Root marginTop={4} required>
                <Field.Label>
                  <Trans>Subject</Trans>
                </Field.Label>
                <Input
                  onChange={(e) => setSubject(e.target.value)}
                  size="sm"
                  value={subject}
                />
              </Field.Root>
              <Field.Root marginTop={4} required>
                <Field.Label>
                  <Trans>Message</Trans>
                </Field.Label>
                <Textarea
                  onChange={(e) => setBody(e.target.value)}
                  rows={8}
                  size="sm"
                  value={body}
                />
              </Field.Root>
              {notice ? (
                <Text
                  color={notice.error ? "red.500" : "green.600"}
                  fontSize="sm"
                  marginTop={3}
                >
                  {notice.error ?? notice.success}
                </Text>
              ) : null}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          {summary ? (
            <Button color="fg" onClick={onClose} size="sm" variant="outline">
              <Trans>Close</Trans>
            </Button>
          ) : (
            <Stack direction="row">
              <Button
                color="fg"
                disabled={!ready}
                onClick={() => send(true)}
                size="sm"
                variant="outline"
              >
                <Trans>Send test to me</Trans>
              </Button>
              <Button
                color="white"
                colorPalette="purple"
                disabled={!ready || !preview?.recipients}
                onClick={() => send(false)}
                size="sm"
              >
                <Trans>Send to</Trans> {preview?.recipients ?? 0}
              </Button>
            </Stack>
          )}
        </DialogFooter>
      </DialogContent>
    </DialogRoot>
  );
}
