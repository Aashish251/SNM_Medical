import { expect, it } from "vitest";
import { mailDraft } from "./mailDraft";
it("preserves the supplied recipient, message, subject and line breaks in a draft", () => {
  const url = new URL(mailDraft("office@example.com", "Dates & times", ["Please call", "A + B"]));
  expect(url.protocol).toBe("mailto:");
  expect(url.pathname).toBe("office@example.com");
  expect(url.searchParams.get("subject")).toBe("Dates & times");
  expect(url.searchParams.get("body")).toBe("Please call\nA + B");
});
