import { prisma } from "@/lib/prisma";
import { emsUrl, sendBitpartMessage } from "@/app/_lib/bitpart";
import { bitpartHosts } from "@/app/_lib/adminStatus";
import { PAGE_SIZE } from "@/app/_lib/adminUsers";
import { renderTemplate } from "@/app/_lib/templateCsml";

const param = (params, name) => {
  const value = params?.[name];
  return (Array.isArray(value) ? value[0] : value)?.trim() || "";
};

const SORTS = {
  name: (dir) => [{ name: dir }],
  updated: (dir) => [{ updatedAt: dir }],
  bots: (dir) => [{ bots: { _count: dir } }, { name: "asc" }],
  grants: (dir) => [{ grants: { _count: dir } }, { name: "asc" }],
};

export const templatesQuery = (params = {}) => {
  const q = param(params, "q");
  const sort = SORTS[param(params, "sort")] ? param(params, "sort") : "name";
  const dir = param(params, "dir") === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number.parseInt(param(params, "page"), 10) || 1);

  return {
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        }
      : {},
    orderBy: SORTS[sort](dir),
    skip: (page - 1) * PAGE_SIZE,
    take: PAGE_SIZE,
    page,
    sort,
    dir,
  };
};

export const listTemplates = async (params) => {
  const { where, orderBy, skip, take, page, sort, dir } =
    templatesQuery(params);
  const [templates, total] = await Promise.all([
    prisma.botTemplate.findMany({
      where,
      orderBy,
      skip,
      take,
      select: {
        id: true,
        name: true,
        description: true,
        updatedAt: true,
        _count: { select: { bots: true, grants: true } },
      },
    }),
    prisma.botTemplate.count({ where }),
  ]);

  return {
    templates: templates.map(({ _count, ...t }) => ({
      ...t,
      bots: _count.bots,
      grants: _count.grants,
    })),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
    sort,
    dir,
  };
};

const responseText = (response) =>
  typeof response?.data?.response === "string"
    ? response.data.response
    : JSON.stringify(response?.data?.response ?? "Bitpart rejected the CSML.");

export const validateTemplate = async (
  csml,
  {
    send = sendBitpartMessage,
    host = bitpartHosts()[0],
    id = `template-check-${globalThis.crypto.randomUUID()}`,
  } = {},
) => {
  if (!host) {
    return { ok: false, error: "BITPART_SERVER_HOSTS is not configured." };
  }

  try {
    const response = await send(host, {
      message_type: "CreateBot",
      data: {
        id,
        apps_endpoint: emsUrl("ems"),
        flows: [
          {
            id: "Default",
            name: "Default",
            content: renderTemplate(csml, "000000"),
            commands: [],
          },
        ],
        default_flow: "Default",
      },
    });

    return response?.message_type === "Error"
      ? { ok: false, error: responseText(response) }
      : { ok: true };
  } catch (error) {
    return {
      ok: false,
      error: error?.message ?? "Bitpart couldn't be reached.",
    };
  } finally {
    await send(host, { message_type: "DeleteBot", data: { id } }).catch(
      () => {},
    );
  }
};
