"use node";

import { getAuthUserId } from "@convex-dev/auth/server";
import { ConvexError, v } from "convex/values";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { action } from "./_generated/server";
import { api, internal } from "./_generated/api";

type RecordRow = Record<string, unknown>;

function formatValue(key: string, value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.map(String).join(", ");
  if (typeof value === "object") return JSON.stringify(value);
  if (typeof value === "number") {
    if (/date|at$/i.test(key) && value > 1_000_000_000) {
      return new Date(value).toLocaleDateString("en-KE", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    if (/amount|total|value|budget|cost|price|fee|paid|subtotal/i.test(key)) {
      return new Intl.NumberFormat("en-KE", {
        style: "currency",
        currency: "KES",
        maximumFractionDigits: 0,
      }).format(value);
    }
    return new Intl.NumberFormat("en-KE").format(value);
  }
  return String(value);
}

function replacePlaceholders(
  body: string,
  record: RecordRow,
  context: Record<string, string>,
) {
  return body.replace(
    /\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g,
    (_match, key: string) => {
      if (key in context) return context[key];
      return formatValue(key, record[key]);
    },
  );
}

function sanitize(text: string) {
  return Array.from(
    text.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-"),
  )
    .filter((character) => {
      const code = character.charCodeAt(0);
      return (
        character === "\n" ||
        character === "\r" ||
        character === "\t" ||
        (code >= 32 && code <= 255)
      );
    })
    .join("");
}

function wrap(
  text: string,
  maxWidth: number,
  widthOf: (value: string) => number,
) {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      const next = current ? `${current} ${word}` : word;
      if (widthOf(next) > maxWidth && current) {
        lines.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export const generate = action({
  args: {
    templateId: v.id("documentTemplates"),
    recordType: v.optional(v.string()),
    recordId: v.optional(v.string()),
    documentName: v.optional(v.string()),
  },
  handler: async (ctx, args): Promise<{ documentId: string; name: string }> => {
    const userId = await getAuthUserId(ctx);
    if (!userId) throw new ConvexError("Sign in to continue.");
    const access = await ctx.runQuery(api.admin.myAccess);
    if (!access.admin)
      throw new ConvexError(
        "Administrator access is required to generate controlled documents.",
      );
    const template = await ctx.runQuery(internal.documents.templateById, {
      id: args.templateId,
    });
    if (!template) throw new ConvexError("Document template not found.");
    if (!template.active) throw new ConvexError("This template is paused.");

    let record: RecordRow = {};
    if (args.recordType && args.recordId) {
      record = (await ctx.runQuery(api.records.get, {
        entity: args.recordType,
        id: args.recordId,
      })) as RecordRow;
    }

    const context: Record<string, string> = {
      today: new Date().toLocaleDateString("en-KE", {
        day: "numeric",
        month: "long",
        year: "numeric",
      }),
      generated_by: access.name,
      document_type: template.kind.replace(/_/g, " "),
    };
    const subject = replacePlaceholders(template.subject, record, context);
    const body = replacePlaceholders(template.body, record, context);

    const pdf = await PDFDocument.create();
    pdf.setTitle(subject);
    pdf.setAuthor("GatherOS");
    pdf.setSubject(template.name);
    const regular = await pdf.embedFont(StandardFonts.Helvetica);
    const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
    const pageSize: [number, number] = [595.28, 841.89];
    const margin = 54;
    let page = pdf.addPage(pageSize);
    let y = pageSize[1] - margin;

    const ensureSpace = (needed: number) => {
      if (y - needed < margin) {
        page = pdf.addPage(pageSize);
        y = pageSize[1] - margin;
      }
    };

    page.drawRectangle({
      x: 0,
      y: pageSize[1] - 10,
      width: pageSize[0],
      height: 10,
      color: rgb(0.04, 0.29, 0.22),
    });
    page.drawText("GATHEROS", {
      x: margin,
      y,
      size: 9,
      font: bold,
      color: rgb(0.05, 0.35, 0.27),
    });
    y -= 28;
    for (const line of wrap(subject, pageSize[0] - margin * 2, (value) =>
      bold.widthOfTextAtSize(value, 19),
    )) {
      ensureSpace(24);
      page.drawText(sanitize(line), {
        x: margin,
        y,
        size: 19,
        font: bold,
        color: rgb(0.06, 0.1, 0.09),
      });
      y -= 24;
    }
    y -= 6;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageSize[0] - margin, y },
      thickness: 0.75,
      color: rgb(0.82, 0.86, 0.84),
    });
    y -= 24;

    for (const line of wrap(body, pageSize[0] - margin * 2, (value) =>
      regular.widthOfTextAtSize(value, 10.5),
    )) {
      ensureSpace(16);
      if (line) {
        page.drawText(sanitize(line), {
          x: margin,
          y,
          size: 10.5,
          font: regular,
          color: rgb(0.12, 0.16, 0.15),
          lineHeight: 15,
        });
      }
      y -= line ? 15 : 8;
    }

    ensureSpace(60);
    y -= 18;
    page.drawLine({
      start: { x: margin, y },
      end: { x: pageSize[0] - margin, y },
      thickness: 0.5,
      color: rgb(0.82, 0.86, 0.84),
    });
    y -= 18;
    page.drawText(`Generated by ${access.name} on ${context.today}.`, {
      x: margin,
      y,
      size: 8,
      font: regular,
      color: rgb(0.42, 0.46, 0.45),
    });
    page.drawText(`Template: ${template.name} v${template.version}`, {
      x: margin,
      y: y - 12,
      size: 8,
      font: regular,
      color: rgb(0.42, 0.46, 0.45),
    });

    const bytes = await pdf.save();
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const storageId = await ctx.storage.store(
      new Blob([buffer], { type: "application/pdf" }),
    );
    const documentName =
      args.documentName?.trim() ||
      `${template.name} — ${subject}`.slice(0, 120);
    const documentId = await ctx.runMutation(
      internal.documents.recordGenerated,
      {
        templateId: template._id,
        name: documentName,
        recordType: args.recordType,
        recordId: args.recordId,
        storageId,
        version: template.version,
        generatedBy: userId,
        generatedByName: access.name,
      },
    );
    return { documentId, name: documentName };
  },
});
