const TAGS = /\([^)]*\)|\[[^\]]*\]|\*[^*]*\*/g;
const FILLER = /^(?:u+[hm]+|h+m+|m+(?:h+m+)?|a+h+|o+h+|e+r+m*|e+h+|e+m+|h+u+h+|(?:ha)+h?|(?:he)+h?|э+м*|м+|х+м+|а+г+а+|у+г+у+)$/u;

export function noiseLike(text: string): boolean {
  const words = text
    .replace(TAGS, " ")
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter((word) => word !== "");
  return words.every((word) => FILLER.test(word));
}
