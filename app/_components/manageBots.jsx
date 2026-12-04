"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Badge, Box, Input, Link, Stack, Table, Text } from "@chakra-ui/react";

import {
  adminCheckBot,
  adminCheckBots,
  adminDeleteBots,
  adminResaveBots,
  adminGeneratePasscode,
  adminRelinkBot,
  adminResaveBot,
  adminSetPasscode,
  adminUnlinkBot,
} from "@/app/_actions/admin";
import { Button } from "@/app/_components/ui/button";
import {
  DialogBody,
  DialogCloseTrigger,
  DialogContent,
  DialogHeader,
  DialogRoot,
  DialogTitle,
} from "@/app/_components/ui/dialog";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import LinkInstructions from "@/app/_components/linkInstructions";
import Pager from "@/app/_components/managePager";
import BulkDialog, {
  SelectCell,
  useSelection,
} from "@/app/_components/manageBulk";
import { useParamUpdater } from "@/app/_components/manageParams";
import SearchBox from "@/app/_components/manageSearch";
import { geistMono } from "@/app/fonts";

const STATUS = {
  linked: ["Linked", "green"],
  unlinked: ["Unlinked", "yellow"],
  failing: ["Failing", "red"],
  unreachable: ["Can't reach bitpart", "orange"],
  stale: ["Not checked recently", "gray"],
};

const TYPES = ["broadcast", "tipline", "helpdesk", "vpn", "esim", "custom"];

const SORTABLE = {
  name: "Bot",
  owner: "Owner",
  status: "Status",
  created: "Created",
};

const ago = (value) => {
  if (!value) return "never checked";
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60000);
  if (minutes < 1) return "checked just now";
  if (minutes < 120) return `checked ${minutes} min ago`;
  return `checked ${Math.round(minutes / 60)} h ago`;
};

const Result = ({ result }) =>
  result?.success ? (
    <Text color="green.600" fontSize="sm" marginTop={3}>
      {result.success}
    </Text>
  ) : result?.error ? (
    <Text color="red.500" fontSize="sm" marginTop={3}>
      {result.error}
    </Text>
  ) : null;

function Filters({ bots, params }) {
  const { t } = useLingui();

  const update = useParamUpdater();

  const select = (name, label, options) => (
    <NativeSelectRoot size="sm" width="44">
      <NativeSelectField
        aria-label={label}
        onChange={(e) => update({ [name]: e.target.value })}
        value={params[name] ?? ""}
      >
        <option value="">
          <Trans>{label}: any</Trans>
        </option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </NativeSelectField>
    </NativeSelectRoot>
  );

  return (
    <Stack direction="row" gap={3} wrap="wrap">
      <SearchBox
        initial={params.q ?? ""}
        onSearch={(q) => update({ q })}
        placeholder={t`Search bot, public name, id or owner`}
        width="72"
      />
      {select(
        "type",
        "Type",
        TYPES.map((t) => [t, t]),
      )}
      {select(
        "instance",
        "Server",
        bots.instances.map((i) => [i.host, i.name]),
      )}
      {select(
        "status",
        "Status",
        Object.entries(STATUS).map(([value, [text]]) => [value, text]),
      )}
    </Stack>
  );
}

function SortHeader({ bots, field }) {
  const update = useParamUpdater();
  const active = bots.sort === field;

  return (
    <Table.ColumnHeader>
      <Button
        color="fg"
        onClick={() =>
          update({
            sort: field,
            dir: active && bots.dir === "desc" ? "asc" : "desc",
          })
        }
        size="xs"
        variant="ghost"
      >
        {SORTABLE[field]}
        {active ? (bots.dir === "asc" ? " ↑" : " ↓") : ""}
      </Button>
    </Table.ColumnHeader>
  );
}

function BotDialog({ bot, onClose }) {
  const { t } = useLingui();

  const [result, setResult] = useState(null);
  const [pending, setPending] = useState(false);
  const [confirmUnlink, setConfirmUnlink] = useState(false);
  const [passcode, setPasscode] = useState("");
  const [qr, setQr] = useState("");

  const run = async (action) => {
    setPending(true);
    setResult(null);
    try {
      const outcome = await action();
      if (outcome?.qr) setQr(outcome.qr);
      setResult(outcome?.qr ? null : outcome);
    } finally {
      setPending(false);
    }
  };

  return (
    <DialogRoot
      onOpenChange={(e) => !e.open && onClose()}
      open
      scrollBehavior="inside"
      size="lg"
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            {bot.botName}
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody paddingBottom={6}>
          <Text fontSize="sm">
            <Trans>
              Owned by {bot.owner}, on {bot.instance}.
            </Trans>
          </Text>

          <Stack direction="row" marginTop={4} wrap="wrap">
            <Button
              as="a"
              color="fg"
              href={`/my-bots/view/${bot.id}`}
              size="sm"
              variant="outline"
            >
              <Trans>View</Trans>
            </Button>
            <Button
              as="a"
              color="fg"
              href={`/my-bots/edit/${bot.id}`}
              size="sm"
              variant="outline"
            >
              <Trans>Edit fields</Trans>
            </Button>
            <Button
              color="fg"
              disabled={pending}
              onClick={() => run(() => adminResaveBot(bot.id))}
              size="sm"
              variant="outline"
            >
              <Trans>Re-save to bitpart</Trans>
            </Button>
          </Stack>

          <Text
            className={geistMono.className}
            fontSize="sm"
            fontWeight="bold"
            marginTop={6}
          >
            <Trans>Admin code</Trans>
          </Text>
          <Stack direction="row" marginTop={2}>
            <Input
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={t`New admin code`}
              size="sm"
              value={passcode}
            />
            <Button
              color="fg"
              disabled={pending}
              onClick={async () =>
                setPasscode((await adminGeneratePasscode()).passcode ?? "")
              }
              size="sm"
              variant="outline"
            >
              <Trans>Generate</Trans>
            </Button>
            <Button
              color="fg"
              disabled={pending || !passcode.trim()}
              onClick={() => run(() => adminSetPasscode(bot.id, passcode))}
              size="sm"
              variant="outline"
            >
              <Trans>Save</Trans>
            </Button>
          </Stack>

          <Text
            className={geistMono.className}
            fontSize="sm"
            fontWeight="bold"
            marginTop={6}
          >
            <Trans>Signal</Trans>
          </Text>
          {confirmUnlink ? (
            <Box borderRadius="md" borderWidth="1px" marginTop={2} padding={4}>
              <Text fontSize="sm">
                <Trans>
                  Unlink this bot from Signal? It stops sending and receiving
                  messages. The phone will still list the linked device until
                  it&apos;s removed in Signal&apos;s settings.
                </Trans>
              </Text>
              <Stack direction="row" marginTop={3}>
                <Button
                  color="white"
                  colorPalette="red"
                  disabled={pending}
                  onClick={() => {
                    setConfirmUnlink(false);
                    run(() => adminUnlinkBot(bot.id));
                  }}
                  size="sm"
                >
                  <Trans>Unlink</Trans>
                </Button>
                <Button
                  color="fg"
                  onClick={() => setConfirmUnlink(false)}
                  size="sm"
                  variant="outline"
                >
                  <Trans>Cancel</Trans>
                </Button>
              </Stack>
            </Box>
          ) : (
            <Stack direction="row" marginTop={2}>
              <Button
                color="fg"
                disabled={pending}
                onClick={() => setConfirmUnlink(true)}
                size="sm"
                variant="outline"
              >
                <Trans>Unlink</Trans>
              </Button>
              <Button
                color="fg"
                disabled={pending}
                onClick={() => run(() => adminRelinkBot(bot.id))}
                size="sm"
                variant="outline"
              >
                <Trans>Relink</Trans>
              </Button>
            </Stack>
          )}

          <Result result={result} />
          {qr ? (
            <Box marginTop={4}>
              <LinkInstructions color="purple.500" qrLink={qr} />
            </Box>
          ) : null}
        </DialogBody>
      </DialogContent>
    </DialogRoot>
  );
}

export default function BotsTab({ bots, params }) {
  const { t } = useLingui();

  const router = useRouter();
  const update = useParamUpdater();
  const [rows, setRows] = useState({});
  const [checking, setChecking] = useState(null);
  const [open, setOpen] = useState(null);
  const [bulk, setBulk] = useState(null);
  const [checkingMany, setCheckingMany] = useState(false);
  const selection = useSelection(bots.bots.map((bot) => bot.id));

  const checkSelected = async () => {
    setCheckingMany(true);
    try {
      const result = await adminCheckBots(selection.selected);
      if (result.bots) {
        setRows((current) => ({
          ...current,
          ...Object.fromEntries(result.bots.map((bot) => [bot.id, bot])),
        }));
      }
    } finally {
      setCheckingMany(false);
    }
  };

  const check = async (id) => {
    setChecking(id);
    try {
      const result = await adminCheckBot(id);
      if (result.bot) setRows((current) => ({ ...current, [id]: result.bot }));
    } finally {
      setChecking(null);
    }
  };

  const list = bots.bots.map((bot) => rows[bot.id] ?? bot);
  const names = Object.fromEntries(list.map((bot) => [bot.id, bot.botName]));
  const selectedItems = selection.selected.map((id) => ({
    id,
    label: names[id] ?? id,
  }));
  const labelled = (outcome) =>
    outcome?.results
      ? {
          results: outcome.results.map((r) => ({ ...r, label: r.botName })),
        }
      : outcome;

  return (
    <Box marginTop={6}>
      <Filters bots={bots} params={params} />

      {bots.owners.length ? (
        <Stack alignItems="center" direction="row" gap={3} marginTop={4}>
          <Text fontSize="sm">
            <Trans>Bots owned by {bots.owners.join(", ")}</Trans>
          </Text>
          <Button
            color="fg"
            onClick={() => update({ owners: "" })}
            size="xs"
            variant="ghost"
          >
            <Trans>Show all owners</Trans>
          </Button>
        </Stack>
      ) : null}

      <Stack
        alignItems="center"
        direction="row"
        gap={3}
        marginTop={4}
        wrap="wrap"
      >
        <Text fontSize="sm">
          <Trans>{selection.selected.length} selected</Trans>
        </Text>
        <Button
          color="fg"
          disabled={!selection.selected.length || checkingMany}
          onClick={checkSelected}
          size="sm"
          variant="outline"
        >
          {checkingMany ? "Checking…" : "Check selected"}
        </Button>
        <Button
          color="fg"
          disabled={!selection.selected.length}
          onClick={() => setBulk("resave")}
          size="sm"
          variant="outline"
        >
          <Trans>Re-save selected</Trans>
        </Button>
        <Button
          color="fg"
          disabled={!selection.selected.length}
          onClick={() => setBulk("delete")}
          size="sm"
          variant="outline"
        >
          <Trans>Delete selected</Trans>
        </Button>
        {selection.selected.length ? (
          <Button
            color="fg"
            onClick={selection.clear}
            size="sm"
            variant="ghost"
          >
            <Trans>Clear selection</Trans>
          </Button>
        ) : null}
      </Stack>

      <Box marginTop={4} overflowX="auto">
        <Table.Root size="sm">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>
                <SelectCell
                  checked={selection.allOnPage}
                  label={t`Select all on this page`}
                  onChange={selection.togglePage}
                />
              </Table.ColumnHeader>
              <SortHeader bots={bots} field="name" />
              <Table.ColumnHeader>
                <Trans>Public name</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Type</Trans>
              </Table.ColumnHeader>
              <SortHeader bots={bots} field="owner" />
              <Table.ColumnHeader>
                <Trans>Server</Trans>
              </Table.ColumnHeader>
              <SortHeader bots={bots} field="status" />
              <SortHeader bots={bots} field="created" />
              <Table.ColumnHeader />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {list.map((bot) => {
              const [label, color] = STATUS[bot.status] ?? STATUS.stale;

              return (
                <Table.Row key={bot.id}>
                  <Table.Cell>
                    <SelectCell
                      checked={selection.selected.includes(bot.id)}
                      label={`Select ${bot.botName}`}
                      onChange={(on) => selection.toggle(bot.id, on)}
                    />
                  </Table.Cell>
                  <Table.Cell className={geistMono.className}>
                    {bot.botName}
                  </Table.Cell>
                  <Table.Cell>{bot.name}</Table.Cell>
                  <Table.Cell>{bot.type}</Table.Cell>
                  <Table.Cell>
                    <Link
                      color="fg"
                      onClick={(e) => {
                        e.preventDefault();
                        router.push(`/manage?tab=bots&owners=${bot.ownerId}`);
                      }}
                      href={`/manage?tab=bots&owners=${bot.ownerId}`}
                      variant="underline"
                    >
                      {bot.owner}
                    </Link>
                  </Table.Cell>
                  <Table.Cell className={geistMono.className}>
                    {bot.instance}
                  </Table.Cell>
                  <Table.Cell>
                    <Badge colorPalette={color}>{label}</Badge>
                    <Text color="fg.muted" fontSize="xs">
                      {ago(bot.lastCheckedAt)}
                    </Text>
                  </Table.Cell>
                  <Table.Cell>
                    {new Date(bot.createdAt).toLocaleDateString()}
                  </Table.Cell>
                  <Table.Cell>
                    <Stack direction="row">
                      <Button
                        color="fg"
                        disabled={checking === bot.id}
                        onClick={() => check(bot.id)}
                        size="xs"
                        variant="outline"
                      >
                        {checking === bot.id ? "Checking…" : "Check now"}
                      </Button>
                      <Button
                        color="fg"
                        onClick={() => setOpen(bot)}
                        size="xs"
                        variant="outline"
                      >
                        <Trans>Manage</Trans>
                      </Button>
                    </Stack>
                  </Table.Cell>
                </Table.Row>
              );
            })}
          </Table.Body>
        </Table.Root>
      </Box>
      {list.length ? null : (
        <Text fontSize="sm" marginTop={4}>
          <Trans>No bots match.</Trans>
        </Text>
      )}

      <Pager
        page={bots.page}
        pages={bots.pages}
        size={bots.size}
        total={bots.total}
      />

      {bulk ? (
        <BulkDialog
          confirmLabel={
            bulk === "delete"
              ? `Delete ${selection.selected.length} bots`
              : `Re-save ${selection.selected.length} bots`
          }
          description={
            bulk === "delete"
              ? "These bots will be deleted from bitpart and the dashboard. This can't be undone."
              : "These bots will be re-saved to bitpart one at a time."
          }
          destructive={bulk === "delete"}
          items={selectedItems}
          onClose={(changed) => {
            if (changed) {
              if (bulk === "delete") selection.clear();
              router.refresh();
            }
            setBulk(null);
          }}
          run={async () =>
            labelled(
              bulk === "delete"
                ? await adminDeleteBots(selection.selected)
                : await adminResaveBots(selection.selected),
            )
          }
          title={bulk === "delete" ? "Delete bots" : "Re-save bots"}
        />
      ) : null}
      {open ? (
        <BotDialog
          bot={open}
          onClose={() => {
            setOpen(null);
            router.refresh();
          }}
        />
      ) : null}
    </Box>
  );
}
