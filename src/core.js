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
export function formatText(r){
  const lines = ["=== Import Graph ===", r.summary || "", ""];
  if (r.metrics) lines.push("Metrics: " + Object.entries(r.metrics).filter(([,v]) => typeof v !== "object").map(([k,v]) => k + "=" + v).join(", "));
  const items = Array.isArray(r.items) ? r.items : [];
  lines.push("", "Findings (" + items.length + "):");
  items.forEach((f, i) => lines.push((i + 1) + "). [" + (f.level || "info") + "] " + (f.where || "-") + " " + (f.id || "") + ": " + (f.message || "")));
  return lines.join("\n");
}
export function formatJson(r){ return JSON.stringify(r, null, 2); }
