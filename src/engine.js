/* Deterministic ingest -> normalize -> analyze -> score pipeline. Pure ESM. */
import { TOOL, VERSION, scoreReport, rulesFromFindings } from './rules.js';

export const analyze = function(raw) {
      const graph = {}, external = new Set();
      let current = "(root)";
      String(raw || "").split(/\r?\n/).forEach(line => {
        const file = line.match(/^\s*(?:\/\/|#+)\s*FILE:\s*(\S+)/i);
        if (file) { current = file[1]; graph[current] = graph[current] || []; return; }
        if (!graph[current]) graph[current] = [];
        const m = line.match(/(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+[^'"]*?\s+from\s+|require\()\s*['"]([^'"]+)['"]/);
        if (m) {
          const target = m[1];
          if (target.startsWith(".")) {
            const dir = current.includes("/") ? current.slice(0, current.lastIndexOf("/") + 1) : "";
            graph[current].push(dir + target.replace(/^\.\//, ""));
          } else external.add(target);
        }
      });
      const names = Object.keys(graph), items = [], state = {}, stack = [];
      const dfs = n => {
        state[n] = 1; stack.push(n);
        (graph[n] || []).forEach(next => {
          if (state[next] === 1) {
            const cycle = stack.slice(stack.indexOf(next)).concat(next);
            items.push({id:"CYCLE", level:"high", where:cycle.join(" → "), message:"Dependency cycle detected"});
          } else if (!state[next]) dfs(next);
        });
        stack.pop(); state[n] = 2;
      };
      names.forEach(n => { if (!state[n]) dfs(n); });
      names.forEach(n => { if (!names.some(x => (graph[x] || []).includes(n))) items.push({id:"ORPHAN", level:"info", where:n, message:"No module in this snippet imports this file"}); });
      return {
        tool: "import-graph",
        summary: "Parsed " + names.length + " files, " + external.size + " external modules and " + items.filter(x => x.id === "CYCLE").length + " cycles.",
        metrics: {files:names.length, edges:Object.values(graph).reduce((a,b) => a+b.length, 0), external:external.size, findings:items.length},
        items
      };
    };

export function normalizeInput(raw, opts){
  let text = String(raw == null ? '' : raw).replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const maxLines = Math.max(1, Number(opts && opts.maxLines) || 100000);
  const lines = text.split('\n');
  const truncated = lines.length > maxLines;
  return { text: truncated ? lines.slice(0, maxLines).join('\n') : text, truncated: truncated };
}

export function checksum(text){
  let h = 2166136261;
  const s = String(text || '');
  for (let i = 0; i < s.length; i++){ h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function ingest(raw, opts){
  const norm = normalizeInput(raw, opts);
  const bytes = new TextEncoder().encode(norm.text).length;
  return { text: norm.text, bytes: bytes, lines: norm.text ? norm.text.split('\n').length : 0, checksum: checksum(norm.text), truncated: norm.truncated };
}

export function analyzeDocument(raw, opts){
  const input = ingest(raw, opts);
  const parsed = analyze(input.text, opts) || { summary: '', metrics: {}, items: [] };
  const sc = scoreReport(parsed);
  const items = Array.isArray(parsed.items) ? parsed.items : [];
  return {
    tool: TOOL,
    version: VERSION,
    summary: parsed.summary || '',
    metrics: Object.assign({}, parsed.metrics || {}, {
      bytes: input.bytes, lines: input.lines, checksum: input.checksum,
      findings: items.length, score: sc.score, grade: sc.grade,
      high: sc.counts.high, warn: sc.counts.warn, info: sc.counts.info
    }),
    score: sc.score,
    grade: sc.grade,
    counts: sc.counts,
    items: items,
    rules: rulesFromFindings(parsed)
  };
}
