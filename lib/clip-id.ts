export function isValidId(id: string) {
  return id !== "new" && id !== "api" && /^[a-zA-Z0-9_-]{3,32}$/.test(id);
}
