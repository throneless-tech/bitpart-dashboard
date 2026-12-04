export const PAGE_SIZES = [10, 25, 50, 100];

export const DEFAULT_PAGE_SIZE = 25;

const first = (value) => (Array.isArray(value) ? value[0] : value);

export const pageSize = (params) => {
  const size = Number.parseInt(first(params?.size), 10);
  return PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE;
};

export const paging = (params) => {
  const size = pageSize(params);
  const page = Math.max(1, Number.parseInt(first(params?.page), 10) || 1);

  return { page, size, skip: (page - 1) * size, take: size };
};

export const pageCount = (total, size) => Math.max(1, Math.ceil(total / size));
