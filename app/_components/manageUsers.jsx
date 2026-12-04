"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Badge, Box, IconButton, Stack, Table, Text } from "@chakra-ui/react";
import { LuPencil, LuTrash2 } from "react-icons/lu";

import { Button } from "@/app/_components/ui/button";
import { Checkbox } from "@/app/_components/ui/checkbox";
import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import EmailUsersDialog from "@/app/_components/manageEmailUsers";
import AddUserDialog from "@/app/_components/manageAddUser";
import DeleteUsersDialog from "@/app/_components/manageDeleteUsers";
import EditUserDialog from "@/app/_components/manageEditUser";
import Pager from "@/app/_components/managePager";
import { useParamUpdater } from "@/app/_components/manageParams";
import SearchBox from "@/app/_components/manageSearch";
import { geistMono } from "@/app/fonts";

const EMAIL_COLORS = {
  confirmed: "green",
  unconfirmed: "yellow",
  none: "gray",
};

const MFA_LABELS = { none: "None", totp: "TOTP", email: "Email", both: "Both" };

const FILTERS = [
  [
    "email",
    "Email",
    { confirmed: "Confirmed", unconfirmed: "Unconfirmed", none: "None" },
  ],
  [
    "mfa",
    "Two-step",
    { none: "None", totp: "TOTP", email: "Email", both: "Both" },
  ],
  ["passkey", "Passkey", { yes: "Has passkey", no: "No passkey" }],
  ["bots", "Bots", { yes: "Has bots", no: "No bots" }],
  ["admin", "Admin", { yes: "Admins", no: "Not admins" }],
];

const SORTABLE = {
  username: "Username",
  bots: "Bots",
  created: "Created",
  lastLogin: "Last login",
};

const formatDate = (value) =>
  value ? new Date(value).toLocaleDateString() : "Never";

function Filters({ params }) {
  const { t } = useLingui();

  const update = useParamUpdater();

  return (
    <Stack direction="row" gap={3} wrap="wrap">
      <SearchBox
        initial={params.q ?? ""}
        onSearch={(q) => update({ q })}
        placeholder={t`Search username or email`}
        width="64"
      />
      {FILTERS.map(([name, label, options]) => (
        <NativeSelectRoot key={name} size="sm" width="40">
          <NativeSelectField
            aria-label={label}
            onChange={(e) => update({ [name]: e.target.value })}
            value={params[name] ?? ""}
          >
            <option value="">
              <Trans>{label}: any</Trans>
            </option>
            {Object.entries(options).map(([value, text]) => (
              <option key={value} value={value}>
                {text}
              </option>
            ))}
          </NativeSelectField>
        </NativeSelectRoot>
      ))}
    </Stack>
  );
}

function SortHeader({ field, users, textAlign }) {
  const update = useParamUpdater();
  const active = users.sort === field;
  const arrow = active ? (users.dir === "asc" ? " ↑" : " ↓") : "";

  return (
    <Table.ColumnHeader textAlign={textAlign}>
      <Button
        color="fg"
        onClick={() =>
          update({
            sort: field,
            dir: active && users.dir === "desc" ? "asc" : "desc",
          })
        }
        size="xs"
        variant="ghost"
      >
        {SORTABLE[field]}
        {arrow}
      </Button>
    </Table.ColumnHeader>
  );
}

export default function UsersTab({ params, users }) {
  const { t } = useLingui();

  const router = useRouter();
  const [selected, setSelected] = useState([]);
  const [editing, setEditing] = useState(null);
  const [emailing, setEmailing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);

  const pageIds = users.users.map((u) => u.id);
  const allOnPage =
    pageIds.length > 0 && pageIds.every((id) => selected.includes(id));

  const toggle = (id, on) =>
    setSelected((current) =>
      on ? [...new Set([...current, id])] : current.filter((x) => x !== id),
    );

  const togglePage = (on) =>
    setSelected((current) =>
      on
        ? [...new Set([...current, ...pageIds])]
        : current.filter((id) => !pageIds.includes(id)),
    );

  return (
    <Box marginTop={6}>
      <Filters params={params} />

      <Stack
        alignItems="center"
        direction="row"
        gap={3}
        marginTop={4}
        wrap="wrap"
      >
        <Text fontSize="sm">
          <Trans>{selected.length} selected</Trans>
        </Text>
        <Button
          color="fg"
          disabled={!selected.length}
          onClick={() => setEmailing(true)}
          size="sm"
          variant="outline"
        >
          <Trans>Email selected</Trans>
        </Button>
        <Button
          color="fg"
          disabled={!selected.length}
          onClick={() =>
            router.push(`/manage?tab=bots&owners=${selected.join(",")}`)
          }
          size="sm"
          variant="outline"
        >
          <Trans>View bots</Trans>
        </Button>
        <Button
          color="fg"
          disabled={!selected.length}
          onClick={() => setDeleting(selected)}
          size="sm"
          variant="outline"
        >
          <Trans>Delete selected</Trans>
        </Button>
        <Button
          color="white"
          colorPalette="purple"
          onClick={() => setAdding(true)}
          size="sm"
        >
          <Trans>Add user</Trans>
        </Button>
        {selected.length ? (
          <Button
            color="fg"
            onClick={() => setSelected([])}
            size="sm"
            variant="ghost"
          >
            <Trans>Clear selection</Trans>
          </Button>
        ) : null}
      </Stack>

      <Box overflowX="auto" marginTop={4}>
        <Table.Root size="sm">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>
                <Checkbox
                  aria-label={t`Select all on this page`}
                  checked={allOnPage}
                  onCheckedChange={(e) => togglePage(!!e.checked)}
                />
              </Table.ColumnHeader>
              <SortHeader field="username" users={users} />
              <Table.ColumnHeader>
                <Trans>Email</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Two-step</Trans>
              </Table.ColumnHeader>
              <SortHeader field="bots" textAlign="end" users={users} />
              <SortHeader field="created" users={users} />
              <SortHeader field="lastLogin" users={users} />
              <Table.ColumnHeader />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {users.users.map((user) => (
              <Table.Row key={user.id}>
                <Table.Cell>
                  <Checkbox
                    aria-label={`Select ${user.username}`}
                    checked={selected.includes(user.id)}
                    onCheckedChange={(e) => toggle(user.id, !!e.checked)}
                  />
                </Table.Cell>
                <Table.Cell className={geistMono.className}>
                  {user.username}
                  {user.isAdmin ? (
                    <Badge colorPalette="purple" marginInlineStart={2}>
                      <Trans>admin</Trans>
                    </Badge>
                  ) : null}
                </Table.Cell>
                <Table.Cell>
                  <Stack alignItems="center" direction="row" gap={2}>
                    <Text fontSize="sm">{user.email ?? "—"}</Text>
                    <Badge colorPalette={EMAIL_COLORS[user.emailState]}>
                      {user.emailState}
                    </Badge>
                  </Stack>
                </Table.Cell>
                <Table.Cell>
                  <Text fontSize="sm">
                    {MFA_LABELS[user.mfa]}
                    {user.passkeys
                      ? `, ${user.passkeys} passkey${user.passkeys === 1 ? "" : "s"}`
                      : ""}
                  </Text>
                </Table.Cell>
                <Table.Cell textAlign="end">
                  {user.bots} / {user.botLimit}
                </Table.Cell>
                <Table.Cell>{formatDate(user.createdAt)}</Table.Cell>
                <Table.Cell>{formatDate(user.lastLoginAt)}</Table.Cell>
                <Table.Cell>
                  <IconButton
                    aria-label={`Edit ${user.username}`}
                    color="fg"
                    onClick={() => setEditing(user.id)}
                    size="xs"
                    variant="ghost"
                  >
                    <LuPencil />
                  </IconButton>
                  <IconButton
                    aria-label={`Delete ${user.username}`}
                    color="fg"
                    onClick={() => setDeleting([user.id])}
                    size="xs"
                    variant="ghost"
                  >
                    <LuTrash2 />
                  </IconButton>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Box>
      {users.users.length ? null : (
        <Text fontSize="sm" marginTop={4}>
          <Trans>No users match.</Trans>
        </Text>
      )}

      <Pager
        page={users.page}
        pages={users.pages}
        size={users.size}
        total={users.total}
      />

      {editing ? (
        <EditUserDialog
          onClose={() => {
            setEditing(null);
            router.refresh();
          }}
          userId={editing}
        />
      ) : null}
      {adding ? (
        <AddUserDialog
          onClose={() => {
            setAdding(false);
            router.refresh();
          }}
        />
      ) : null}
      {deleting ? (
        <DeleteUsersDialog
          onClose={(changed) => {
            if (changed) {
              setSelected((current) =>
                current.filter((id) => !deleting.includes(id)),
              );
              router.refresh();
            }
            setDeleting(null);
          }}
          userIds={deleting}
        />
      ) : null}
      {emailing ? (
        <EmailUsersDialog
          onClose={() => setEmailing(false)}
          userIds={selected}
        />
      ) : null}
    </Box>
  );
}
