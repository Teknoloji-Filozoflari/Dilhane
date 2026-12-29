import React, { useImperativeHandle, useLayoutEffect, useRef } from "react";
import { theme, rounded } from "./theme";

// Web only: used by ReadingText.web.tsx.
export type TooltipContent = { title?: string; text: string }[];
export type TooltipHandle = {
  show: (anchor: HTMLElement, content: TooltipContent) => void;
  hide: () => void;
};
const ID = "reading-tooltip";
const GAP = 8;
const clip = (text: string) =>
  text.length > 320 ? text.slice(0, 320).trimEnd() + "…" : text;

// The part of the window the text can be seen in: scrolling panes cut it.
function visibleTop(element: HTMLElement) {
  let top = 0;
  for (
    let parent = element.parentElement;
    parent;
    parent = parent.parentElement
  )
    if (/auto|scroll|hidden/.test(getComputedStyle(parent).overflowY))
      top = Math.max(top, parent.getBoundingClientRect().top);
  return top;
}

// One balloon for the whole text. It keeps its own state, so hovering a word
// does not render the story again. It always fits the text column and moves
// below the word when there is no room above.
export function WordTooltip({ ref }: { ref: React.Ref<TooltipHandle> }) {
  const [tip, setTip] = React.useState<{
    anchor: HTMLElement;
    content: TooltipContent;
  } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => ({
    show: (anchor, content) => setTip({ anchor, content }),
    hide: () => setTip(null),
  }));
  useLayoutEffect(() => {
    const element = box.current;
    const parent = element?.offsetParent;
    if (!tip || !element || !parent) return;
    const area = parent.getBoundingClientRect();
    const word = tip.anchor.getBoundingClientRect();
    const { width, height } = element.getBoundingClientRect();
    const middle = word.left - area.left + word.width / 2;
    const left = Math.min(middle - width / 2, area.width - width);
    const above = word.top - GAP - height >= visibleTop(element);
    element.style.left = `${Math.max(0, left)}px`;
    element.style.top = `${
      above ? word.top - area.top - GAP - height : word.bottom - area.top + GAP
    }px`;
    element.style.visibility = "visible";
    tip.anchor.setAttribute("aria-describedby", ID);
    const hide = () => setTip(null);
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") hide();
    };
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    window.addEventListener("keydown", onKey);
    return () => {
      tip.anchor.removeAttribute("aria-describedby");
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
      window.removeEventListener("keydown", onKey);
    };
  }, [tip]);
  if (!tip) return null;
  return (
    <div
      ref={box}
      id={ID}
      role="tooltip"
      lang="tr"
      style={{
        position: "absolute",
        left: 0,
        top: 0,
        visibility: "hidden",
        zIndex: 3,
        boxSizing: "border-box",
        width: "max-content",
        maxWidth: "min(320px, 100%)",
        padding: "9px 13px",
        borderRadius: rounded(10),
        border: `1px solid ${theme.field}`,
        background: theme.surface,
        color: theme.ink,
        font: "15px/1.45 system-ui, sans-serif",
        whiteSpace: "pre-line",
        overflowWrap: "anywhere",
        boxShadow: "0 6px 20px #00000040",
        pointerEvents: "none",
      }}
    >
      {tip.content.map((part, index) => (
        <div key={index} style={{ marginTop: index ? 6 : 0 }}>
          {part.title && (
            <strong style={{ display: "block" }}>{part.title}</strong>
          )}
          {clip(part.text)}
        </div>
      ))}
    </div>
  );
}
