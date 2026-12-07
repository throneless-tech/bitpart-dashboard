"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import {
  Badge,
  Box,
  Heading,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
} from "@chakra-ui/react";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { adminSetMaintenance } from "@/app/_actions/admin";
import { Button } from "@/app/_components/ui/button";

import AuditTab from "@/app/_components/manageAudit";
import BotsTab from "@/app/_components/manageBots";
import TemplatesTab from "@/app/_components/manageTemplates";
import UsersTab from "@/app/_components/manageUsers";
import { geistMono } from "@/app/fonts";

const SERVER_COLORS = {
  reachable: "green",
  unreachable: "red",
  timeout: "orange",
  error: "red",
};

const BOT_TYPE_LABELS = {
  broadcast: "Broadcast",
  tipline: "Tipline",
  helpdesk: "Helpdesk",
  vpn: "VPN",
  esim: "eSIM",
  custom: "Custom",
};

const STATUS_LABELS = {
  linked: ["Linked", "green.500"],
  unlinked: ["Unlinked", "yellow.500"],
  failing: ["Failing", "red.500"],
  unreachable: ["Dashboard can't reach bitpart", "orange.500"],
  stale: ["Not checked recently", "gray.400"],
};

const SubHeading = ({ children }) => (
  <Heading
    as="h2"
    className={geistMono.className}
    marginBottom={4}
    marginTop={10}
    size="md"
  >
    {children}
  </Heading>
);

const Figure = ({ label, value }) => (
  <Box borderRadius="md" borderWidth="1px" padding={4}>
    <Text color="fg.muted" fontSize="sm">
      {label}
    </Text>
    <Text className={geistMono.className} fontSize="2xl" fontWeight="bold">
      {value}
    </Text>
  </Box>
);

function Servers({ servers }) {
  if (!servers.length) {
    return (
      <Text fontSize="sm">
        <Trans>BITPART_SERVER_HOSTS is not set.</Trans>
      </Text>
    );
  }

  return (
    <Table.Root size="sm">
      <Table.Header>
        <Table.Row>
          <Table.ColumnHeader>
            <Trans>Server</Trans>
          </Table.ColumnHeader>
          <Table.ColumnHeader>
            <Trans>Status</Trans>
          </Table.ColumnHeader>
          <Table.ColumnHeader textAlign="end">
            <Trans>Response time</Trans>
          </Table.ColumnHeader>
          <Table.ColumnHeader textAlign="end">
            <Trans>Bots</Trans>
          </Table.ColumnHeader>
        </Table.Row>
      </Table.Header>
      <Table.Body>
        {servers.map((server) => (
          <Table.Row key={server.host}>
            <Table.Cell className={geistMono.className}>
              {server.instance}
            </Table.Cell>
            <Table.Cell>
              <Badge colorPalette={SERVER_COLORS[server.status] ?? "gray"}>
                {server.status}
              </Badge>
            </Table.Cell>
            <Table.Cell textAlign="end">
              <Trans>{server.latencyMs} ms</Trans>
            </Table.Cell>
            <Table.Cell textAlign="end">{server.bots}</Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </Table.Root>
  );
}

function BotStatus({ botStatus, total }) {
  return (
    <Stack gap={3}>
      {Object.entries(STATUS_LABELS).map(([key, [label, color]]) => {
        const value = botStatus[key] ?? 0;
        const share = total ? (value / total) * 100 : 0;

        return (
          <Box key={key}>
            <Stack direction="row" justifyContent="space-between">
              <Text fontSize="sm">{label}</Text>
              <Text className={geistMono.className} fontSize="sm">
                {value}
              </Text>
            </Stack>
            <Box
              backgroundColor="bg.muted"
              borderRadius="sm"
              height={2}
              marginTop={1}
            >
              <Box
                backgroundColor={color}
                borderRadius="sm"
                height="100%"
                width={`${share}%`}
              />
            </Box>
          </Box>
        );
      })}
    </Stack>
  );
}

function MaintenanceSwitch({ on }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);

  const set = async (value) => {
    setPending(true);
    try {
      setResult(await adminSetMaintenance(value));
      setConfirming(false);
      router.refresh();
    } finally {
      setPending(false);
    }
  };

  return (
    <Box>
      <Stack alignItems="center" direction="row" gap={3}>
        <Badge colorPalette={on ? "orange" : "green"}>
          {on ? <Trans>On</Trans> : <Trans>Off</Trans>}
        </Badge>
        <Text fontSize="sm">
          <Trans>
            While it's on, everyone except admins sees a maintenance page.
            Admins can still log in at /login.
          </Trans>
        </Text>
      </Stack>
      {confirming ? (
        <Box borderRadius="md" borderWidth="1px" marginTop={3} padding={4}>
          <Text fontSize="sm">
            <Trans>
              Turn on maintenance mode? Users will be logged out of the
              dashboard until it's turned off. Bots keep running.
            </Trans>
          </Text>
          <Stack direction="row" marginTop={3}>
            <Button
              color="white"
              colorPalette="orange"
              disabled={pending}
              onClick={() => set(true)}
              size="sm"
            >
              <Trans>Turn on maintenance mode</Trans>
            </Button>
            <Button
              color="fg"
              onClick={() => setConfirming(false)}
              size="sm"
              variant="outline"
            >
              <Trans>Cancel</Trans>
            </Button>
          </Stack>
        </Box>
      ) : (
        <Button
          color="fg"
          disabled={pending}
          marginTop={3}
          onClick={() => (on ? set(false) : setConfirming(true))}
          size="sm"
          variant="outline"
        >
          {on ? (
            <Trans>Turn off maintenance mode</Trans>
          ) : (
            <Trans>Turn on maintenance mode…</Trans>
          )}
        </Button>
      )}
      {result?.success ? (
        <Text color="green.600" fontSize="sm" marginTop={2}>
          {result.success}
        </Text>
      ) : null}
    </Box>
  );
}

function Status({ status }) {
  const { t } = useLingui();

  return (
    <>
      <SubHeading>
        <Trans>Maintenance mode</Trans>
      </SubHeading>
      <MaintenanceSwitch on={status.maintenance} />

      <SubHeading>
        <Trans>Servers</Trans>
      </SubHeading>
      <Servers servers={status.servers} />

      <SubHeading>
        <Trans>Users</Trans>
      </SubHeading>
      <SimpleGrid columns={[2, 4]} gap={4}>
        <Figure label={t`Users`} value={status.users.total} />
        <Figure
          label={t`Confirmed email`}
          value={status.users.confirmedEmail}
        />
        <Figure label={t`Two-step verification`} value={status.users.mfa} />
        <Figure label={t`Passkeys`} value={status.users.passkeys} />
      </SimpleGrid>

      <SubHeading>
        <Trans>Bots by type</Trans>
      </SubHeading>
      <SimpleGrid columns={[2, 3, 6]} gap={4}>
        {Object.entries(BOT_TYPE_LABELS).map(([type, label]) => (
          <Figure key={type} label={label} value={status.botTypes[type] ?? 0} />
        ))}
      </SimpleGrid>

      <SubHeading>
        <Trans>Bot status</Trans>
      </SubHeading>
      <Text color="fg.muted" fontSize="sm" marginBottom={4}>
        <Trans>From the alert poller&apos;s last check of each bot.</Trans>{" "}
        {status.lastPoll
          ? `Last poll: ${new Date(status.lastPoll).toLocaleString()}.`
          : "No bot has been checked yet."}
      </Text>
      <BotStatus botStatus={status.botStatus} total={status.totalBots} />
    </>
  );
}

export default function Manage({
  tab,
  params,
  status,
  users,
  bots,
  templates,
  audit,
}) {
  const router = useRouter();

  return (
    <Tabs.Root
      onValueChange={(e) => router.push(`/manage?tab=${e.value}`)}
      value={tab}
      variant="line"
    >
      <Tabs.List>
        <Tabs.Trigger value="status">
          <Trans>Status</Trans>
        </Tabs.Trigger>
        <Tabs.Trigger value="users">
          <Trans>Users</Trans>
        </Tabs.Trigger>
        <Tabs.Trigger value="bots">
          <Trans>Bots</Trans>
        </Tabs.Trigger>
        <Tabs.Trigger value="templates">
          <Trans>Templates</Trans>
        </Tabs.Trigger>
        <Tabs.Trigger value="audit">
          <Trans>Audit log</Trans>
        </Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value={tab}>
        {tab === "status" && status ? <Status status={status} /> : null}
        {tab === "users" && users ? (
          <UsersTab params={params} users={users} />
        ) : null}
        {tab === "bots" && bots ? (
          <BotsTab bots={bots} params={params} />
        ) : null}
        {tab === "templates" && templates ? (
          <TemplatesTab params={params} templates={templates} />
        ) : null}
        {tab === "audit" && audit ? (
          <AuditTab audit={audit} params={params} />
        ) : null}
      </Tabs.Content>
    </Tabs.Root>
  );
}
