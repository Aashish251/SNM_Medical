export function mailDraft(recipient: string, subject: string, lines: string[]) {
  const address = encodeURIComponent(recipient.trim()).replace(/%40/g, "@");
  return "mailto:" + address + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(lines.join("\n"));
}
