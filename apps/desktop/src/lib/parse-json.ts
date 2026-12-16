/** JSON.parse that yields null for malformed text; validate the result with a schema. */
export const parseJsonOrNull = (data: string) => {
  try {
    return JSON.parse(data);
  } catch {
    return null;
  }
};
