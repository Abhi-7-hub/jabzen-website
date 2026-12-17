"use client";

import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

function isSafeUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    return u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:";
  } catch {
    return false;
  }
}

function renderInline(text: string): React.ReactNode[] {
  // Splits inline links, bold, italic, and inline code safely into React elements
  const tokenRegex = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  const parts = text.split(tokenRegex);

  return parts.map((part, idx) => {
    if (!part) return null;

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-[#111]">
          {part.slice(2, -2)}
        </strong>
      );
    }

    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded border border-neutral-200 bg-[#ECECEC] px-1.5 py-0.5 font-mono text-[12px] text-[#111]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }

    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return (
        <em key={idx} className="italic text-[#111]">
          {part.slice(1, -1)}
        </em>
      );
    }

    const linkMatch = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (linkMatch) {
      const [, label, href] = linkMatch;
      if (isSafeUrl(href)) {
        return (
          <a
            key={idx}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#111] underline decoration-neutral-400 hover:decoration-[#111]"
          >
            {label}
          </a>
        );
      }
      return <span key={idx}>{label}</span>;
    }

    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard fallback unavailable
    }
  };

  return (
    <div className="my-2 rounded-xl border border-neutral-200 bg-[#FAFAFA] overflow-hidden">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-neutral-200 bg-[#ECECEC] text-[10px] font-mono text-[#404040]">
        <span>{language || "code"}</span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 hover:text-[#111] transition-colors"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-700" /> : <Copy className="h-3 w-3" />}
          <span>{copied ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-xs font-mono text-[#111] leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export function MarkdownMessage({ content }: { content: string }) {
  if (!content) return null;

  // Split by fenced code blocks first cleanly
  const segments = content.split(/```([a-zA-Z0-9_-]*)\n([\s\S]*?)```/g);
  const blocks: React.ReactNode[] = [];

  for (let i = 0; i < segments.length; i += 3) {
    const prose = segments[i];
    if (prose) {
      const lines = prose.split(/\r?\n/);
      let listBuffer: { ordered: boolean; items: string[] } | null = null;

      const flushList = (keyPrefix: string) => {
        if (!listBuffer) return;
        const Tag = listBuffer.ordered ? "ol" : "ul";
        blocks.push(
          <Tag
            key={keyPrefix}
            className={`my-1.5 space-y-1 pl-5 text-sm ${
              listBuffer.ordered ? "list-decimal" : "list-disc"
            }`}
          >
            {listBuffer.items.map((item, j) => (
              <li key={j}>{renderInline(item)}</li>
            ))}
          </Tag>
        );
        listBuffer = null;
      };

      lines.forEach((line, lineIdx) => {
        const trimmed = line.trim();
        const key = `${i}-${lineIdx}`;

        if (!trimmed) {
          flushList(`${key}-flush`);
          return;
        }

        const ulMatch = /^[-*]\s+(.+)$/.exec(trimmed);
        if (ulMatch) {
          if (listBuffer && listBuffer.ordered) flushList(`${key}-ul-flush`);
          if (!listBuffer) listBuffer = { ordered: false, items: [] };
          listBuffer.items.push(ulMatch[1]);
          return;
        }

        const olMatch = /^\d+\.\s+(.+)$/.exec(trimmed);
        if (olMatch) {
          if (listBuffer && !listBuffer.ordered) flushList(`${key}-ol-flush`);
          if (!listBuffer) listBuffer = { ordered: true, items: [] };
          listBuffer.items.push(olMatch[1]);
          return;
        }

        flushList(`${key}-pre`);

        if (trimmed.startsWith("### ")) {
          blocks.push(
            <h4 key={key} className="text-sm font-semibold text-[#111] mt-2 mb-1">
              {renderInline(trimmed.slice(4))}
            </h4>
          );
        } else if (trimmed.startsWith("## ")) {
          blocks.push(
            <h3 key={key} className="text-sm font-semibold text-[#111] mt-2 mb-1">
              {renderInline(trimmed.slice(3))}
            </h3>
          );
        } else if (trimmed.startsWith("# ")) {
          blocks.push(
            <h2 key={key} className="text-base font-semibold text-[#111] mt-2 mb-1">
              {renderInline(trimmed.slice(2))}
            </h2>
          );
        } else if (trimmed.startsWith("> ")) {
          blocks.push(
            <blockquote
              key={key}
              className="border-l-2 border-neutral-400 pl-3 my-1.5 text-[#404040] italic"
            >
              {renderInline(trimmed.slice(2))}
            </blockquote>
          );
        } else {
          blocks.push(
            <p key={key} className="my-1 leading-relaxed">
              {renderInline(trimmed)}
            </p>
          );
        }
      });

      flushList(`${i}-end`);
    }

    const lang = segments[i + 1];
    const code = segments[i + 2];
    if (code !== undefined) {
      blocks.push(<CodeBlock key={`code-${i}`} language={lang || ""} code={code.replace(/\n$/, "")} />);
    }
  }

  return <div className="space-y-0.5 break-words">{blocks}</div>;
}
