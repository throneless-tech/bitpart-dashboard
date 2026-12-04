"use client";
import { Trans, useLingui } from "@lingui/react/macro";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import {
  Badge,
  Box,
  Field,
  Input,
  Spinner,
  Stack,
  Table,
  Text,
  Textarea,
} from "@chakra-ui/react";

import {
  adminDeleteTemplate,
  adminDeleteTemplates,
  adminGrantTemplates,
  adminFindUsers,
  adminGetTemplate,
  adminSaveTemplate,
  adminSetTemplateUsers,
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
import Pager from "@/app/_components/managePager";
import BulkDialog, {
  SelectCell,
  useSelection,
} from "@/app/_components/manageBulk";
import { useParamUpdater } from "@/app/_components/manageParams";
import SearchBox, { SearchInput } from "@/app/_components/manageSearch";
import { geistMono } from "@/app/fonts";

const SORTABLE = {
  name: "Name",
  grants: "Users",
  bots: "Bots",
  updated: "Updated",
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

function SortHeader({ field, templates, textAlign }) {
  const update = useParamUpdater();
  const active = templates.sort === field;

  return (
    <Table.ColumnHeader textAlign={textAlign}>
      <Button
        color="fg"
        onClick={() =>
          update({
            sort: field,
            dir: active && templates.dir === "asc" ? "desc" : "asc",
          })
        }
        size="xs"
        variant="ghost"
      >
        {SORTABLE[field]}
        {active ? (templates.dir === "asc" ? " ↑" : " ↓") : ""}
      </Button>
    </Table.ColumnHeader>
  );
}

function UserPicker({
  selected,
  onChange,
  emptyText = "Nobody can use this template yet.",
}) {
  const { t } = useLingui();

  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);

  useEffect(() => {
    const timer = setTimeout(async () => {
      setFound(q.trim() ? ((await adminFindUsers(q)).users ?? []) : []);
    }, 250);
    return () => clearTimeout(timer);
  }, [q]);

  const ids = selected.map((u) => u.id);

  return (
    <>
      <Stack direction="row" gap={2} wrap="wrap">
        {selected.map((user) => (
          <Badge colorPalette="purple" key={user.id}>
            {user.username}
            <Button
              aria-label={`Remove ${user.username}`}
              color="fg"
              onClick={() => onChange(selected.filter((u) => u.id !== user.id))}
              size="2xs"
              variant="ghost"
            >
              ×
            </Button>
          </Badge>
        ))}
        {selected.length ? null : <Text fontSize="sm">{emptyText}</Text>}
      </Stack>
      <Box marginTop={3}>
        <SearchInput
          onChange={setQ}
          onClear={() => setQ("")}
          placeholder={t`Search users to add`}
          value={q}
        />
      </Box>
      {found
        .filter((user) => !ids.includes(user.id))
        .map((user) => (
          <Button
            color="fg"
            key={user.id}
            marginInlineEnd={2}
            marginTop={2}
            onClick={() => onChange([...selected, user])}
            size="xs"
            variant="outline"
          >
            + {user.username}
          </Button>
        ))}
    </>
  );
}

function TemplateDialog({ onClose, templateId }) {
  const [loading, setLoading] = useState(!!templateId);
  const [values, setValues] = useState({ name: "", description: "", csml: "" });
  const [bots, setBots] = useState(0);
  const [users, setUsers] = useState([]);
  const [id, setId] = useState(templateId);
  const [expanded, setExpanded] = useState(false);
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!templateId) return;
    adminGetTemplate(templateId).then((loaded) => {
      if (loaded.template) {
        const { name, description, csml } = loaded.template;
        setValues({ name, description: description ?? "", csml });
        setBots(loaded.template.bots);
        setUsers(loaded.template.users);
      } else {
        setResult(loaded);
      }
      setLoading(false);
    });
  }, [templateId]);

  const run = async (action) => {
    setPending(true);
    setResult(null);
    try {
      const outcome = await action();
      if (outcome?.id) setId(outcome.id);
      setResult(outcome);
      return outcome;
    } finally {
      setPending(false);
    }
  };

  const set = (name) => (e) =>
    setValues((current) => ({ ...current, [name]: e.target.value }));

  return (
    <DialogRoot
      onOpenChange={(e) => !e.open && onClose()}
      open
      scrollBehavior="inside"
      size={expanded ? "full" : "lg"}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className={geistMono.className}>
            {id ? values.name || "Template" : "New template"}
          </DialogTitle>
        </DialogHeader>
        <DialogCloseTrigger />
        <DialogBody paddingBottom={6}>
          {loading ? (
            <Spinner />
          ) : (
            <>
              <Field.Root required>
                <Field.Label>
                  <Trans>Name</Trans>
                </Field.Label>
                <Input
                  maxLength={100}
                  onChange={set("name")}
                  size="sm"
                  value={values.name}
                />
              </Field.Root>
              <Field.Root marginTop={4}>
                <Field.Label>
                  <Trans>Short description</Trans>
                </Field.Label>
                <Input
                  maxLength={500}
                  onChange={set("description")}
                  size="sm"
                  value={values.description}
                />
                <Field.HelperText>
                  <Trans>Shown to users when they create a bot.</Trans>
                </Field.HelperText>
              </Field.Root>
              <Field.Root marginTop={4} required>
                <Stack
                  alignItems="center"
                  direction="row"
                  justifyContent="space-between"
                  width="100%"
                >
                  <Field.Label>
                    <Trans>CSML</Trans>
                  </Field.Label>
                  <Button
                    color="fg"
                    onClick={() => setExpanded(!expanded)}
                    size="xs"
                    variant="ghost"
                  >
                    {expanded ? "Shrink" : "Expand"}
                  </Button>
                </Stack>
                <Textarea
                  className={geistMono.className}
                  fontSize="sm"
                  minHeight={expanded ? "60vh" : "64"}
                  onChange={set("csml")}
                  resize="vertical"
                  spellCheck={false}
                  value={values.csml}
                />
                <Field.HelperText>
                  <Trans>
                    Write [passcode] where the bot&apos;s admin code goes; each
                    bot gets its own. The CSML is checked with bitpart before
                    it&apos;s saved.
                  </Trans>
                  {id
                    ? " Existing bots keep their current flow until they're re-saved."
                    : ""}
                </Field.HelperText>
              </Field.Root>
              <Button
                color="white"
                colorPalette="purple"
                disabled={pending || !values.name.trim() || !values.csml.trim()}
                marginTop={4}
                onClick={() => run(() => adminSaveTemplate(id, values))}
                size="sm"
              >
                {pending ? "Checking…" : id ? "Save" : "Create"}
              </Button>
              <Result result={result} />

              {id ? (
                <>
                  <Text
                    className={geistMono.className}
                    fontSize="sm"
                    fontWeight="bold"
                    marginTop={8}
                  >
                    <Trans>Who can use it</Trans>
                  </Text>
                  <Box marginTop={2}>
                    <UserPicker onChange={setUsers} selected={users} />
                  </Box>
                  <Button
                    color="fg"
                    disabled={pending}
                    marginTop={3}
                    onClick={() =>
                      run(() =>
                        adminSetTemplateUsers(
                          id,
                          users.map((u) => u.id),
                        ),
                      )
                    }
                    size="sm"
                    variant="outline"
                  >
                    <Trans>Save users</Trans>
                  </Button>

                  <Text
                    className={geistMono.className}
                    fontSize="sm"
                    fontWeight="bold"
                    marginTop={8}
                  >
                    <Trans>Delete</Trans>
                  </Text>
                  {bots ? (
                    <Text fontSize="sm" marginTop={2}>
                      <Trans>
                        {bots} bots use this template, so it can&apos;t be
                        deleted.
                      </Trans>
                    </Text>
                  ) : confirmDelete ? (
                    <Stack direction="row" marginTop={2}>
                      <Button
                        color="white"
                        colorPalette="red"
                        disabled={pending}
                        onClick={async () => {
                          const outcome = await run(() =>
                            adminDeleteTemplate(id),
                          );
                          if (outcome?.success) onClose();
                        }}
                        size="sm"
                      >
                        <Trans>Delete template</Trans>
                      </Button>
                      <Button
                        color="fg"
                        onClick={() => setConfirmDelete(false)}
                        size="sm"
                        variant="outline"
                      >
                        <Trans>Cancel</Trans>
                      </Button>
                    </Stack>
                  ) : (
                    <Button
                      color="fg"
                      marginTop={2}
                      onClick={() => setConfirmDelete(true)}
                      size="sm"
                      variant="outline"
                    >
                      <Trans>Delete…</Trans>
                    </Button>
                  )}
                </>
              ) : null}
            </>
          )}
        </DialogBody>
      </DialogContent>
    </DialogRoot>
  );
}

export default function TemplatesTab({ params, templates }) {
  const { t } = useLingui();

  const router = useRouter();
  const update = useParamUpdater();
  const [open, setOpen] = useState(null);
  const [bulk, setBulk] = useState(null);
  const [grantUsers, setGrantUsers] = useState([]);
  const selection = useSelection(templates.templates.map((t) => t.id));
  const names = Object.fromEntries(
    templates.templates.map((t) => [t.id, t.name]),
  );
  const selectedItems = selection.selected.map((id) => ({
    id,
    label: names[id] ?? id,
  }));

  return (
    <Box marginTop={6}>
      <Stack direction="row" gap={3} justifyContent="space-between" wrap="wrap">
        <SearchBox
          initial={params.q ?? ""}
          onSearch={(q) => update({ q })}
          placeholder={t`Search name or description`}
          width="64"
        />
        <Button
          color="white"
          colorPalette="purple"
          onClick={() => setOpen("new")}
          size="sm"
        >
          <Trans>Add template</Trans>
        </Button>
      </Stack>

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
          disabled={!selection.selected.length}
          onClick={() => {
            setGrantUsers([]);
            setBulk("grant");
          }}
          size="sm"
          variant="outline"
        >
          <Trans>Assign to users</Trans>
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
              <SortHeader field="name" templates={templates} />
              <Table.ColumnHeader>
                <Trans>Description</Trans>
              </Table.ColumnHeader>
              <SortHeader
                field="grants"
                templates={templates}
                textAlign="end"
              />
              <SortHeader field="bots" templates={templates} textAlign="end" />
              <SortHeader field="updated" templates={templates} />
              <Table.ColumnHeader />
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {templates.templates.map((template) => (
              <Table.Row key={template.id}>
                <Table.Cell>
                  <SelectCell
                    checked={selection.selected.includes(template.id)}
                    label={`Select ${template.name}`}
                    onChange={(on) => selection.toggle(template.id, on)}
                  />
                </Table.Cell>
                <Table.Cell className={geistMono.className}>
                  {template.name}
                </Table.Cell>
                <Table.Cell>
                  <Text fontSize="sm" lineClamp={2}>
                    {template.description}
                  </Text>
                </Table.Cell>
                <Table.Cell textAlign="end">{template.grants}</Table.Cell>
                <Table.Cell textAlign="end">{template.bots}</Table.Cell>
                <Table.Cell>
                  {new Date(template.updatedAt).toLocaleDateString()}
                </Table.Cell>
                <Table.Cell>
                  <Button
                    color="fg"
                    onClick={() => setOpen(template.id)}
                    size="xs"
                    variant="outline"
                  >
                    <Trans>Edit</Trans>
                  </Button>
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table.Root>
      </Box>
      {templates.templates.length ? null : (
        <Text fontSize="sm" marginTop={4}>
          <Trans>No templates yet.</Trans>
        </Text>
      )}

      <Pager
        page={templates.page}
        pages={templates.pages}
        size={templates.size}
        total={templates.total}
      />

      {bulk ? (
        <BulkDialog
          confirmLabel={
            bulk === "delete"
              ? `Delete ${selection.selected.length} templates`
              : "Give access"
          }
          description={
            bulk === "delete"
              ? "These templates will be deleted. Templates that bots still use are skipped."
              : "These users will be able to create bots from these templates. Existing access isn't removed."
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
          ready={bulk === "delete" || grantUsers.length > 0}
          run={async () => {
            if (bulk === "grant") {
              return adminGrantTemplates(
                selection.selected,
                grantUsers.map((u) => u.id),
              );
            }
            const outcome = await adminDeleteTemplates(selection.selected);
            return outcome.results
              ? {
                  results: outcome.results.map((r) => ({
                    ...r,
                    label: r.name,
                  })),
                }
              : outcome;
          }}
          title={bulk === "delete" ? "Delete templates" : "Assign to users"}
        >
          {bulk === "grant" ? (
            <Box marginTop={4}>
              <UserPicker
                emptyText={t`No users chosen yet.`}
                onChange={setGrantUsers}
                selected={grantUsers}
              />
            </Box>
          ) : null}
        </BulkDialog>
      ) : null}
      {open ? (
        <TemplateDialog
          onClose={() => {
            setOpen(null);
            router.refresh();
          }}
          templateId={open === "new" ? null : open}
        />
      ) : null}
    </Box>
  );
}
