import { analyze, formatText, formatJson } from '../src/core.js';
const input = document.getElementById('input'), output = document.getElementById('output');
let last = null;
function render() { last = analyze(input.value || ''); output.textContent = formatText(last); }
input.addEventListener('input', render);
document.getElementById('clearBtn').onclick = () => { input.value = ''; render(); };
document.getElementById('exampleBtn').onclick = () => { input.value = "// FILE: src/a.js\nimport { b } from './b.js';\n// FILE: src/b.js\nimport { a } from './a.js';\n// FILE: src/c.js\nimport fs from 'node:fs';\n"; render(); };
document.getElementById('loadBtn').onclick = () => document.getElementById('fileInput').click();
document.getElementById('fileInput').onchange = async (e) => { input.value = await e.target.files[0].text(); render(); };
document.getElementById('formatBtn').onclick = async () => { await navigator.clipboard.writeText(formatJson(last)); };
document.getElementById('downloadBtn').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([formatJson(last)], { type: 'application/json' }));
  a.download = 'import-graph-report.json'; a.click();
};
