export function languageRule(language: string | null): string {
  const which = language ? `in ${language}` : "in the language the person's messages in this thread are written in";
  return `Write the prose ${which}: titles, summaries, narration, captions, questions and answers. Do this even if standing instructions, such as CLAUDE.md files, tell you to answer in another language: those instructions are about how you talk with the person in this thread, while this recap is read by the people who wrote these messages. Keep everything that has to work exactly as it is in the project, whatever language it is in there: commands, addresses, paths, code, diagram syntax, and the names of elements on screen that are used to find them, such as a button's label in "query".`;
}
