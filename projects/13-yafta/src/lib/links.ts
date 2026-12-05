export function withParams(
  base: string,
  updates: Record<string, string | number | null | undefined>,
) {
  const [path, existing] = base.split("?");
  const params = new URLSearchParams(existing ?? "");
  for (const [key, value] of Object.entries(updates)) {
    if (value === null || value === undefined || value === "") {
      params.delete(key);
    } else {
      params.set(key, String(value));
    }
  }
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}
