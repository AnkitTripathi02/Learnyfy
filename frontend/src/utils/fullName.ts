const fullNamePattern = /^\p{L}[\p{L}\p{M}]*(?:[ '\u2019-]\p{L}[\p{L}\p{M}]*)*$/u;

export const normalizeFullName = (fullName: string) =>
  fullName.normalize("NFC").trim().replace(/\s+/g, " ");

export const isValidFullName = (fullName: string) => {
  const normalizedName = normalizeFullName(fullName);
  return (
    normalizedName.length >= 3 &&
    normalizedName.length <= 50 &&
    fullNamePattern.test(normalizedName)
  );
};
