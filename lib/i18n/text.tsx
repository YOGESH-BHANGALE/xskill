"use client";

import { useCallback, useEffect, type ReactNode } from "react";
import { useMessages } from "./client";
import { translate, type Messages } from "./translate";

/** Shows English text in the reader's language. Anything that is not text passes through. */
export function T({ children }: { children?: ReactNode }): ReactNode {
  const messages = useMessages();
  return typeof children === "string" ? translate(messages, children) : children;
}
export function useTr() {
  const messages = useMessages();
  return useCallback((text: string) => translate(messages, text), [messages]);
}

const ATTRIBUTES = ["aria-label", "placeholder", "title", "alt"];

/** Labels and hints live in attributes, which <T> cannot reach. This covers them after the page loads. */
export function AttributeText({ messages }: { messages: Messages }) {
  useEffect(() => {
    const fix = (el: Element) => {
      if (el.closest("[data-no-translate]")) return;
      for (const name of ATTRIBUTES) {
        const now = el.getAttribute(name);
        const next = now && translate(messages, now);
        if (next && next !== now) el.setAttribute(name, next);
      }
    };
    const selector = ATTRIBUTES.map((a) => `[${a}]`).join(",");
    const all = (node: Node) => { if (node instanceof Element) { fix(node); node.querySelectorAll(selector).forEach(fix); } };
    const title = () => {
      const [page, ...rest] = document.title.split(" | ");
      const next = [translate(messages, page ?? ""), ...rest].join(" | ");
      if (next !== document.title) document.title = next;
    };
    all(document.body);
    title();
    const body = new MutationObserver((changes) => changes.forEach((c) => (c.type === "attributes" ? fix(c.target as Element) : c.addedNodes.forEach(all))));
    body.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ATTRIBUTES });
    const head = new MutationObserver(title);
    head.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => { body.disconnect(); head.disconnect(); };
  }, [messages]);
  return null;
}
