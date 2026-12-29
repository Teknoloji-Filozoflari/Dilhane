import React, { useEffect, useMemo, useRef, useState } from "react";
import { theme, rounded } from "../../theme";
import {
  fitView,
  LABEL_SIZE,
  neighbours,
  nodeRadius,
  nodeScale,
  shortLabel,
  visibleLabels,
  zoomAt,
  type EdgeKind,
  type View,
} from "../../word-graph";
import type { WordGraphProps } from "./WordGraph.types";

export const graphDrawable = true;
const EDGE: Record<EdgeKind, { color: string; dash?: string; width: number }> =
  {
    synonym: { color: theme.graphSynonym, width: 2 },
    antonym: { color: theme.graphAntonym, width: 2, dash: "7 5" },
    family: { color: theme.graphFamily, width: 2, dash: "2 4" },
    story: { color: theme.field, width: 1 },
  };
const FONT = "system-ui, sans-serif";

export function WordGraph({
  nodes,
  edges,
  selected,
  onSelect,
}: WordGraphProps) {
  const frame = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  // Null until the learner moves the map: then it always shows everything.
  const [moved, setMoved] = useState<View | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const dragged = useRef(false);
  // Captured pointers report the frame as their target, so the node is kept
  // from the moment it is pressed.
  const pressed = useRef<string | null>(null);
  const fitted = useMemo(
    () => fitView(nodes, size.width, size.height),
    [nodes, size],
  );
  const view = moved ?? fitted;
  const current = useRef(view);
  useEffect(() => {
    current.current = view;
  }, [view]);

  useEffect(() => {
    const element = frame.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      }),
    );
    observer.observe(element);
    // The wheel scrolls the page as usual. It zooms with Ctrl (which is also
    // what a trackpad pinch sends) or once the map has been clicked.
    const wheel = (event: WheelEvent) => {
      if (
        !event.ctrlKey &&
        !event.metaKey &&
        document.activeElement !== element
      )
        return;
      event.preventDefault();
      const area = element.getBoundingClientRect();
      setMoved(
        zoomAt(
          current.current,
          Math.exp(-event.deltaY * (event.ctrlKey ? 0.006 : 0.0018)),
          event.clientX - area.left,
          event.clientY - area.top,
        ),
      );
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", wheel);
    };
  }, []);

  const byId = useMemo(
    () => new Map(nodes.map((node) => [node.id, node])),
    [nodes],
  );
  const links = useMemo(() => neighbours(edges), [edges]);
  const active = hovered ?? selected;
  const near = useMemo(() => {
    if (!active || !byId.has(active)) return null;
    return new Set([
      active,
      ...(links.get(active) ?? []).flatMap((edge) => [
        edge.source,
        edge.target,
      ]),
    ]);
  }, [active, byId, links]);

  // A node picked from the lists is brought into view.
  const target = selected ? byId.get(selected) : undefined;
  useEffect(() => {
    if (!target || !size.width) return;
    setMoved((now) => {
      const { k, x, y } = now ?? current.current;
      const at = { x: target.x * k + x, y: target.y * k + y };
      const inside =
        at.x > 40 &&
        at.y > 40 &&
        at.x < size.width - 40 &&
        at.y < size.height - 40;
      if (inside) return now;
      return {
        k,
        x: size.width / 2 - target.x * k,
        y: size.height / 2 - target.y * k,
      };
    });
  }, [target, size]);

  const narrow = size.width > 0 && size.width < 600;
  const { k } = view;
  // Labels keep their size on screen, so the set only changes with the zoom.
  const labels = useMemo(
    () => visibleLabels(nodes, k, near ? [...near] : []),
    [nodes, k, near],
  );
  const scene = useMemo(
    () => (
      <>
        {edges.map((edge) => {
          const from = byId.get(edge.source);
          const to = byId.get(edge.target);
          if (!from || !to) return null;
          const lit = !near || edge.source === active || edge.target === active;
          const look = EDGE[edge.kind];
          return (
            <line
              key={`${edge.source}|${edge.target}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={look.color}
              strokeWidth={near && lit ? look.width + 0.8 : look.width}
              strokeDasharray={look.dash}
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
              opacity={lit ? (edge.kind === "story" ? 0.75 : 1) : 0.12}
            />
          );
        })}
        {nodes.map((node) => {
          const r = (nodeRadius(node) * nodeScale(k)) / k;
          const lit = !near || near.has(node.id);
          const shape = {
            fill:
              node.kind === "story"
                ? theme.graphStory
                : node.missing
                  ? theme.surface
                  : theme.accent,
            stroke:
              node.id === selected
                ? theme.ink
                : node.missing
                  ? theme.accent
                  : theme.surface,
            strokeWidth: node.id === selected ? 3 : 2,
            vectorEffect: "non-scaling-stroke" as const,
          };
          return (
            <g
              key={node.id}
              data-node={node.id}
              opacity={lit ? 1 : 0.18}
              style={{ cursor: "pointer" }}
            >
              {/* A larger target than the dot itself. */}
              <circle
                cx={node.x}
                cy={node.y}
                r={Math.max(r, 14 / k)}
                fill="transparent"
              />
              {node.kind === "story" ? (
                <rect
                  x={node.x - r}
                  y={node.y - r}
                  width={2 * r}
                  height={2 * r}
                  rx={r * 0.35}
                  {...shape}
                />
              ) : (
                <circle cx={node.x} cy={node.y} r={r} {...shape} />
              )}
            </g>
          );
        })}
        {nodes.map((node) =>
          labels.has(node.id) && (!near || near.has(node.id)) ? (
            <text
              key={node.id}
              x={node.x}
              y={node.y + (nodeRadius(node) * nodeScale(k) + LABEL_SIZE) / k}
              fontSize={LABEL_SIZE / k}
              fontFamily={FONT}
              fontWeight={
                node.kind === "story" || node.id === active ? 700 : 500
              }
              textAnchor="middle"
              fill={theme.ink}
              stroke={theme.surface}
              strokeWidth={4}
              vectorEffect="non-scaling-stroke"
              paintOrder="stroke"
              strokeLinejoin="round"
              pointerEvents="none"
            >
              {shortLabel(node.label)}
            </text>
          ) : null,
        )}
      </>
    ),
    [edges, nodes, byId, near, active, selected, labels, k],
  );

  const nodeAt = (event: React.PointerEvent) =>
    (event.target as Element)
      .closest("[data-node]")
      ?.getAttribute("data-node") ?? null;
  function move(event: React.PointerEvent) {
    const before = pointers.current.get(event.pointerId);
    if (!before) {
      if (event.pointerType !== "touch") setHovered(nodeAt(event));
      return;
    }
    const now = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(
      ([id]) => id !== event.pointerId,
    )?.[1];
    if (
      !dragged.current &&
      !other &&
      Math.hypot(now.x - before.x, now.y - before.y) < 4
    )
      return;
    dragged.current = true;
    const area = frame.current!.getBoundingClientRect();
    let next = current.current;
    if (other) {
      const middle = (point: { x: number; y: number }) => ({
        x: (point.x + other.x) / 2 - area.left,
        y: (point.y + other.y) / 2 - area.top,
      });
      const gap = (point: { x: number; y: number }) =>
        Math.max(1, Math.hypot(point.x - other.x, point.y - other.y));
      const [from, to] = [middle(before), middle(now)];
      next = zoomAt(next, gap(now) / gap(before), from.x, from.y);
      next = { ...next, x: next.x + to.x - from.x, y: next.y + to.y - from.y };
    } else
      next = {
        ...next,
        x: next.x + now.x - before.x,
        y: next.y + now.y - before.y,
      };
    pointers.current.set(event.pointerId, now);
    current.current = next;
    setMoved(next);
  }
  function release(event: React.PointerEvent) {
    const down = pointers.current.delete(event.pointerId);
    if (down && !dragged.current && event.type === "pointerup")
      onSelect(pressed.current);
    if (!pointers.current.size) dragged.current = false;
  }
  const zoom = (factor: number) =>
    setMoved(zoomAt(view, factor, size.width / 2, size.height / 2));
  const button = (label: string, text: string, onClick: () => void) => (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{
        width: 44,
        height: 44,
        borderRadius: rounded(10),
        border: `1px solid ${theme.line}`,
        background: theme.surface,
        color: theme.ink,
        font: `600 18px ${FONT}`,
        cursor: "pointer",
      }}
    >
      {text}
    </button>
  );
  return (
    <div
      style={{
        position: "relative",
        // The menu takes up half of a narrow phone; the map has to fit below
        // it, or a finger could not scroll the page any more.
        height: narrow ? "clamp(240px, 44vh, 420px)" : "min(68vh, 640px)",
        minHeight: narrow ? undefined : 360,
        borderRadius: rounded(18),
        border: `1px solid ${theme.line}`,
        background: theme.surface,
        overflow: "hidden",
      }}
    >
      <div
        ref={frame}
        tabIndex={0}
        role="img"
        aria-label={`Bağlantı grafiği: ${nodes.length} öğe, ${edges.length} bağlantı. Aynı bağlantılar listede de var.`}
        onPointerDown={(event) => {
          pressed.current = nodeAt(event);
          pointers.current.set(event.pointerId, {
            x: event.clientX,
            y: event.clientY,
          });
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={move}
        onPointerUp={release}
        onPointerCancel={release}
        onPointerLeave={() => setHovered(null)}
        onKeyDown={(event) => {
          const step = { "+": 1.25, "=": 1.25, "-": 0.8 }[event.key];
          const pan = {
            ArrowLeft: [60, 0],
            ArrowRight: [-60, 0],
            ArrowUp: [0, 60],
            ArrowDown: [0, -60],
          }[event.key];
          if (step) zoom(step);
          else if (pan)
            setMoved({ ...view, x: view.x + pan[0], y: view.y + pan[1] });
          else if (event.key === "0") setMoved(null);
          else return;
          event.preventDefault();
        }}
        style={{
          position: "absolute",
          inset: 0,
          // While everything is in view, one finger still scrolls the page.
          touchAction: moved ? "none" : "pan-y",
          cursor: "grab",
          userSelect: "none",
        }}
      >
        <svg width="100%" height="100%" aria-hidden="true">
          <g transform={`translate(${view.x} ${view.y}) scale(${k})`}>
            {size.width ? scene : null}
          </g>
        </svg>
      </div>
      <div
        style={{
          position: "absolute",
          right: 12,
          bottom: 12,
          display: "flex",
          gap: 6,
        }}
      >
        {button("Uzaklaştır", "−", () => zoom(0.8))}
        {button("Yakınlaştır", "+", () => zoom(1.25))}
        {button("Tümünü sığdır", "⤢", () => setMoved(null))}
      </div>
    </div>
  );
}
