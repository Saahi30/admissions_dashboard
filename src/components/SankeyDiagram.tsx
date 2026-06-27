import { useEffect, useMemo, useRef, useState, type ReactNode, type MouseEvent as ReactMouseEvent } from "react";
import * as d3 from "d3";
import { sankey, sankeyLinkHorizontal } from "d3-sankey";
import type { FunnelGraph } from "@/types";

const HEIGHT = 640;
const MIN_WIDTH = 760;

interface TooltipData {
  x: number;
  y: number;
  content: ReactNode;
}

interface Props {
  graph: FunnelGraph;
  total: number;
}

function pct(v: number, total: number): string {
  return total ? `${((v / total) * 100).toFixed(1)}%` : "0%";
}

export default function SankeyDiagram({ graph, total }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomRef = useRef<d3.ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const [width, setWidth] = useState(MIN_WIDTH);
  const [transform, setTransform] = useState<d3.ZoomTransform>(d3.zoomIdentity);
  const [hoverNode, setHoverNode] = useState<string | null>(null);
  const [hoverLink, setHoverLink] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipData | null>(null);

  // Responsive width via ResizeObserver.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setWidth(Math.max(MIN_WIDTH, Math.floor(e.contentRect.width)));
    });
    ro.observe(el);
    setWidth(Math.max(MIN_WIDTH, el.clientWidth));
    return () => ro.disconnect();
  }, []);

  // d3-sankey layout (forced canonical column order via nodeAlign).
  const layout = useMemo(() => {
    const w = Math.max(width, MIN_WIDTH);
    const nodesInput = graph.nodes.map((n) => ({ ...n }));
    const linksInput = graph.links.map((l) => ({
      source: l.sourceId,
      target: l.targetId,
      value: l.value,
    }));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const gen = sankey<any, any>()
      .nodeId((d: any) => d.id)
      .nodeAlign((node: any) => node.layer)
      .nodeWidth(18)
      .nodePadding(16)
      .extent([[10, 16], [w - 10, HEIGHT - 16]]);
    const result = gen({ nodes: nodesInput, links: linksInput });
    return { nodes: result.nodes as any[], links: result.links as any[], width: w };
  }, [graph, width]);

  // (Re)bind zoom whenever the graph changes (also refits the view).
  useEffect(() => {
    if (graph.metrics.total === 0 || !svgRef.current) return;
    const svg = d3.select(svgRef.current);
    const z = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.4, 4])
      .on("zoom", (event) => setTransform(event.transform));
    svg.call(z).on("dblclick.zoom", null);
    zoomRef.current = z;
    svg.call(z.transform, d3.zoomIdentity);
    return () => {
      svg.on(".zoom", null);
    };
  }, [graph]);

  const linkPath = useMemo(() => sankeyLinkHorizontal(), []);

  const showTip = (e: ReactMouseEvent, content: ReactNode) => {
    const rect = wrapRef.current?.getBoundingClientRect();
    if (!rect) return;
    setTooltip({ x: e.clientX - rect.left, y: e.clientY - rect.top, content });
  };

  if (graph.metrics.total === 0) {
    return (
      <div
        ref={wrapRef}
        className="flex h-[640px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 text-center"
      >
        <div className="max-w-sm space-y-2">
          <p className="text-lg font-semibold text-slate-700">No students match the current filters</p>
          <p className="text-sm text-slate-500">Adjust or clear the filters to repopulate the funnel.</p>
        </div>
      </div>
    );
  }

  const linkKey = (l: any) => `${l.source.id}>${l.target.id}`;
  const zoomBy = (factor: number) => {
    if (zoomRef.current && svgRef.current) {
      d3.select(svgRef.current)
        .transition()
        .duration(160)
        .call(zoomRef.current.scaleBy, factor);
    }
  };
  const zoomReset = () => {
    if (zoomRef.current && svgRef.current) {
      d3.select(svgRef.current)
        .transition()
        .duration(160)
        .call(zoomRef.current.transform, d3.zoomIdentity);
    }
  };

  const above = tooltip ? tooltip.y > 70 : true;

  return (
    <div ref={wrapRef} className="relative">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500">
          Hover a node or link for counts · scroll to zoom · drag to pan
        </p>
        <div className="flex items-center gap-1">
          <button onClick={() => zoomBy(0.8)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            −
          </button>
          <button onClick={zoomReset} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50">
            Reset
          </button>
          <button onClick={() => zoomBy(1.25)} className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50">
            +
          </button>
        </div>
      </div>

      <svg
        ref={svgRef}
        width={layout.width}
        height={HEIGHT}
        className="block rounded-xl border border-slate-200 bg-white"
      >
        <defs>
          {layout.links.map((l: any) => {
            const id = `grad-${l.source.index}-${l.target.index}`;
            return (
              <linearGradient key={id} id={id} gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor={l.source.color} />
                <stop offset="100%" stopColor={l.target.color} />
              </linearGradient>
            );
          })}
        </defs>

        <g transform={`translate(${transform.x},${transform.y}) scale(${transform.k})`}>
          {/* Links */}
          <g>
            {layout.links.map((l: any) => {
              const key = linkKey(l);
              const hovered = hoverLink === key;
              const connected = hoverNode === l.source.id || hoverNode === l.target.id;
              const opacity = hovered
                ? 0.85
                : hoverLink
                ? 0.1
                : hoverNode
                ? connected
                  ? 0.7
                  : 0.06
                : 0.42;
              const tip = (
                <LinkTip value={l.value} source={l.source.name} target={l.target.name} total={total} />
              );
              return (
                <path
                  key={key}
                  className="sankey-link"
                  d={linkPath(l) as string}
                  stroke={`url(#grad-${l.source.index}-${l.target.index})`}
                  strokeWidth={Math.max(1, l.width)}
                  opacity={opacity}
                  onMouseEnter={(e) => {
                    setHoverLink(key);
                    showTip(e, tip);
                  }}
                  onMouseMove={(e) => showTip(e, tip)}
                  onMouseLeave={() => {
                    setHoverLink(null);
                    setTooltip(null);
                  }}
                />
              );
            })}
          </g>

          {/* Nodes */}
          <g>
            {layout.nodes.map((n: any) => {
              const h = Math.max(2, n.y1 - n.y0);
              const isTerminal = n.layer >= 6;
              const dim = hoverNode && hoverNode !== n.id ? 0.4 : 1;
              const tip = (
                <NodeTip name={n.name} value={n.value} total={total} color={n.color} />
              );
              return (
                <g
                  key={n.id}
                  onMouseEnter={(e) => {
                    setHoverNode(n.id);
                    showTip(e, tip);
                  }}
                  onMouseMove={(e) => showTip(e, tip)}
                  onMouseLeave={() => {
                    setHoverNode(null);
                    setTooltip(null);
                  }}
                >
                  <rect
                    className="sankey-node-rect"
                    x={n.x0}
                    y={n.y0}
                    width={Math.max(2, n.x1 - n.x0)}
                    height={h}
                    fill={n.color}
                    opacity={dim}
                    rx={3}
                  />
                  <text
                    className="sankey-label"
                    x={isTerminal ? n.x0 - 8 : n.x1 + 8}
                    y={(n.y0 + n.y1) / 2}
                    dy="-0.1em"
                    textAnchor={isTerminal ? "end" : "start"}
                    fontSize={12}
                    fontWeight={700}
                    fill="#0f172a"
                  >
                    {n.name}
                  </text>
                  <text
                    className="sankey-label"
                    x={isTerminal ? n.x0 - 8 : n.x1 + 8}
                    y={(n.y0 + n.y1) / 2}
                    dy="1.15em"
                    textAnchor={isTerminal ? "end" : "start"}
                    fontSize={11}
                    fontWeight={600}
                    fill={n.color}
                  >
                    {n.value} · {pct(n.value, total)}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {tooltip && (
        <div
          className="pointer-events-none absolute z-20 rounded-lg border border-slate-200 bg-white/95 px-3 py-2 text-xs shadow-lg backdrop-blur"
          style={{
            left: tooltip.x,
            top: above ? tooltip.y - 8 : tooltip.y + 8,
            transform: above ? "translate(-50%, -100%)" : "translate(-50%, 0)",
          }}
        >
          {tooltip.content}
        </div>
      )}
    </div>
  );
}

function LinkTip({ value, source, target, total }: { value: number; source: string; target: string; total: number }) {
  return (
    <div className="space-y-0.5">
      <div className="text-sm font-bold text-slate-800">{value} students</div>
      <div className="text-slate-600">
        {source} <span className="text-slate-400">→</span> {target}
      </div>
      <div className="text-slate-400">{pct(value, total)} of all students</div>
    </div>
  );
}

function NodeTip({ name, value, total, color }: { name: string; value: number; total: number; color: string }) {
  return (
    <div className="space-y-0.5">
      <div className="flex items-center gap-1.5">
        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: color }} />
        <span className="text-sm font-bold text-slate-800">{name}</span>
      </div>
      <div className="text-slate-600">{value} students in this stage</div>
      <div className="text-slate-400">{pct(value, total)} of all students</div>
    </div>
  );
}
