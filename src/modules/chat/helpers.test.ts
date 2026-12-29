import { describe, expect, it } from "vitest";
import {
  aggregateReactions,
  buildChatSummaryPrompt,
  buildMentionHandle,
  extractMentionedUserIds,
  formatFileSize,
  matchesChatFileMagicBytes,
  parsePollOptions,
  sanitizeAttachmentFilename,
} from "./helpers";

describe("chat helpers", () => {
  it("validates image and document magic bytes and blocks disguised SVG/binary", () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);
    const gif = Buffer.from("GIF89a");
    const webp = Buffer.from("RIFF1234WEBP");
    const pdf = Buffer.from("%PDF-1.7");
    const docx = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    const svg = Buffer.from("<svg xmlns='http://www.w3.org/2000/svg'></svg>");
    const nulText = Buffer.from([0x61, 0x00, 0x62]);

    expect(matchesChatFileMagicBytes(png, "png")).toBe(true);
    expect(matchesChatFileMagicBytes(svg, "png")).toBe(false);
    expect(matchesChatFileMagicBytes(jpg, "jpg")).toBe(true);
    expect(matchesChatFileMagicBytes(gif, "gif")).toBe(true);
    expect(matchesChatFileMagicBytes(webp, "webp")).toBe(true);
    expect(matchesChatFileMagicBytes(pdf, "pdf")).toBe(true);
    expect(matchesChatFileMagicBytes(docx, "docx")).toBe(true);
    expect(matchesChatFileMagicBytes(Buffer.from("hello,world\n"), "csv")).toBe(true);
    expect(matchesChatFileMagicBytes(nulText, "txt")).toBe(false);
  });

  it("sanitizes attachment filenames against path traversal and control characters", () => {
    expect(sanitizeAttachmentFilename("../../etc/passwd")).toBe(".._.._etc_passwd");
    expect(sanitizeAttachmentFilename("notes\r\n<script>.pdf")).toBe("notes_script.pdf");
    expect(sanitizeAttachmentFilename("   ")).toBe("attachment");
  });

  it("extracts @mentions by first name, handle, or email prefix and excludes sender", () => {
    const members = [
      { userId: "u1", name: "Bhagyesh More", email: "bhagyesh@example.com" },
      { userId: "u2", name: "Aarav Kulkarni", email: "aarav.k@example.com" },
      { userId: "u3", name: "Priya Shah", email: "priya@example.com" },
    ];
    expect(
      extractMentionedUserIds("Hey @aarav and @priya_shah please check this!", members, "u1")
    ).toEqual(["u2", "u3"]);
    expect(extractMentionedUserIds("Self ping @bhagyesh", members, "u1")).toEqual([]);
    expect(extractMentionedUserIds("No mentions here", members, "u1")).toEqual([]);
  });

  it("builds stable mention handles and human file sizes", () => {
    expect(buildMentionHandle("Aarav Kulkarni", "aarav@example.com")).toBe("aarav_kulkarni");
    expect(buildMentionHandle("", "user.one@example.com")).toBe("user.one");
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
    expect(formatFileSize(2 * 1024 * 1024)).toBe("2.0 MB");
  });

  it("aggregates emoji reactions with reactedByMe flag", () => {
    const map = aggregateReactions(
      [
        { message_id: "m1", emoji: "👍", user_id: "u1" },
        { message_id: "m1", emoji: "👍", user_id: "u2" },
        { message_id: "m1", emoji: "🎉", user_id: "u2" },
      ],
      "u1"
    );
    expect(map.get("m1")).toEqual([
      { emoji: "👍", count: 2, reactedByMe: true },
      { emoji: "🎉", count: 1, reactedByMe: false },
    ]);
  });

  it("parses poll options safely and formats summary prompt", () => {
    expect(
      parsePollOptions([
        { id: "a", label: "Saturday" },
        { id: "", label: "Sunday" },
        { id: "bad", label: "   " },
      ])
    ).toEqual([
      { id: "a", label: "Saturday" },
      { id: "opt_2", label: "Sunday" },
    ]);

    const prompt = buildChatSummaryPrompt("general", [
      { senderName: "Aarav", body: "Venue confirmed for Hall B", createdAt: "2026-12-29T10:00:00Z" },
    ]);
    expect(prompt).toContain("#general");
    expect(prompt).toContain("Venue confirmed for Hall B");
  });
});
