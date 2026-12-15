// Rebuilds build/index.html from src/. Recovered from the published game on 15 Dec 2026, after the old workspace was lost.
const fs = require('fs'), path = require('path');
let t = fs.readFileSync('src/template.html', 'utf8');
t = t.replace(/\/\*@@([\w.-]+)@@\*\/\n/g, (_, f) => fs.readFileSync(path.join('src', f), 'utf8'));
if (fs.existsSync('build/report.json')) t = t.replace(/const REPORT = \{.*\};?\n/, () => 'const REPORT = ' + fs.readFileSync('build/report.json', 'utf8').trim() + ';\n');
fs.mkdirSync('build', { recursive: true }); fs.writeFileSync('build/index.html', t);
console.log('built build/index.html', (t.length / 1024).toFixed(1), 'KB');
