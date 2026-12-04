"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { Box, Stack, Table, Text } from "@chakra-ui/react";

import {
  NativeSelectField,
  NativeSelectRoot,
} from "@/app/_components/ui/native-select";
import Pager from "@/app/_components/managePager";
import { useParamUpdater } from "@/app/_components/manageParams";
import SearchBox from "@/app/_components/manageSearch";
import { geistMono } from "@/app/fonts";

export const detailLines = (details) =>
  details && typeof details === "object"
    ? Object.entries(details).map(
        ([key, value]) =>
          `${key}: ${value !== null && typeof value === "object" ? JSON.stringify(value) : String(value)}`,
      )
    : [];

const Select = ({ label, name, onChange, options, value }) => (
  <NativeSelectRoot size="sm" width="48">
    <NativeSelectField
      aria-label={label}
      onChange={(e) => onChange({ [name]: e.target.value })}
      value={value ?? ""}
    >
      <option value="">
        <Trans>{label}: any</Trans>
      </option>
      {options.map(([optionValue, text]) => (
        <option key={optionValue} value={optionValue}>
          {text}
        </option>
      ))}
    </NativeSelectField>
  </NativeSelectRoot>
);

export default function AuditTab({ audit, params }) {
  const { t } = useLingui();

  const update = useParamUpdater();

  return (
    <Box marginTop={6}>
      <Stack direction="row" gap={3} wrap="wrap">
        <SearchBox
          initial={params.q ?? ""}
          onSearch={(q) => update({ q })}
          placeholder={t`Search target id`}
          width="56"
        />
        <Select
          label={t`Admin`}
          name="adminId"
          onChange={update}
          options={audit.admins.map((a) => [a.id, a.username])}
          value={params.adminId}
        />
        <Select
          label={t`Action`}
          name="action"
          onChange={update}
          options={audit.actions.map((a) => [a, a])}
          value={params.action}
        />
        <Select
          label={t`Target`}
          name="targetType"
          onChange={update}
          options={audit.targetTypes.map((t) => [t, t])}
          value={params.targetType}
        />
      </Stack>

      <Box marginTop={4} overflowX="auto">
        <Table.Root size="sm">
          <Table.Header>
            <Table.Row>
              <Table.ColumnHeader>
                <Trans>Time</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Admin</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Action</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Target</Trans>
              </Table.ColumnHeader>
              <Table.ColumnHeader>
                <Trans>Details</Trans>
              </Table.ColumnHeader>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {audit.entries.map((entry) => (
              <Table.Row key={entry.id}>
                <Table.Cell whiteSpace="nowrap">
                  {new Date(entry.createdAt).toLocaleString()}
                </Table.Cell>
                <Table.Cell className={geistMono.className}>
                  {entry.adminUsername}
                </Table.Cell>
                <Table.Cell className={geistMono.className}>
                  {entry.action}
                </Table.Cell>
                <Table.Cell>
                  {entry.targetType
                    ? `${entry.targetType} ${entry.targetId ?? ""}`
                    : "—"}
                </Table.Cell>
                <Table.Cell>
                  {detailLines(entry.details).map((line) => (
                    <Text fontSize="sm" key={line}>
                      {line}
                    </Text>
                  ))}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Box>
      {audit.entries.length ? null : (
        <Text fontSize="sm" marginTop={4}>
          <Trans>Nothing has been logged yet.</Trans>
        </Text>
      )}

      <Pager
        page={audit.page}
        pages={audit.pages}
        size={audit.size}
        total={audit.total}
      />
    </Box>
  );
}
