#!/usr/bin/env node
// slim.mjs: keeps a slim mirror of Claude Code's transcripts for ccusage: only the lines that carry token usage, without
// their conversation content. Transcripts only grow, so each run reads just the bytes appended since the last one (offsets
// in state.json). ccusage then reads the mirror (CLAUDE_CONFIG_DIR) instead of gigabytes of transcripts, and still does all
// the counting, de-duplication and pricing itself.
//   node slim.mjs [OUT_DIR]   (default ~/.cache/headroom/slim; prints OUT_DIR)
// Sources: $CLAUDE_CONFIG_DIR (comma-separated) if set, else ~/.claude and ~/.config/claude, as ccusage reads them.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const home = os.homedir();
const out = process.argv[2] ?? path.join(process.env.XDG_CACHE_HOME ?? path.join(home, '.cache'), 'headroom', 'slim');
const roots = (process.env.CLAUDE_CONFIG_DIR?.split(',') ?? [path.join(home, '.claude'), path.join(home, '.config', 'claude')])
    .map(r => path.join(r.trim(), 'projects')).filter(r => fs.existsSync(r));
const statePath = path.join(path.dirname(out), 'slim-state.json');
const VERSION = 4;   // bump when the slim format changes: forces a rebuild
const TOP = ['timestamp', 'sessionId', 'requestId', 'version', 'cwd', 'costUSD', 'isApiErrorMessage', 'isSidechain', 'type'];
let state = {};
try { state = JSON.parse(fs.readFileSync(statePath, 'utf8')); } catch {}
if (state.version !== VERSION || state.out !== out) {
    fs.rmSync(out, {recursive: true, force: true});
    state = {version: VERSION, out, files: {}};
}
const seen = new Set();
const CHUNK = 4 << 20;

// Every usage line is kept, repeats included: dropping repeats changed ccusage's totals for some older transcripts.
function slim(line) {
    if (!line.includes('"usage"'))
        return null;
    let o;
    try { o = JSON.parse(line); } catch { return null; }
    if (!o?.message?.usage)
        return null;
    // only what ccusage reads to count, de-duplicate and price a line
    const keep = {};
    for (const k of TOP)
        if (o[k] !== undefined)
            keep[k] = o[k];
    const {iterations, ...usage} = o.message.usage;   // iterations: per-step detail, not priced
    keep.message = {id: o.message.id, model: o.message.model, usage};
    return JSON.stringify(keep);
}

function walk(dir, rel, root) {
    let entries;
    try { entries = fs.readdirSync(dir, {withFileTypes: true}); } catch { return; }
    for (const e of entries) {
        const src = path.join(dir, e.name), r = path.join(rel, e.name);
        if (e.isDirectory())
            walk(src, r, root);
        else if (e.isFile() && e.name.endsWith('.jsonl'))
            sync(src, path.join(out, 'projects', `${roots.length > 1 ? `${roots.indexOf(root)}-` : ''}${r}`));
    }
}

function sync(src, dst) {
    seen.add(src);
    let st;
    try { st = fs.statSync(src); } catch { return; }
    let s = state.files[src];
    if (!s || s.ino !== st.ino || st.size < s.offset || !fs.existsSync(dst)) {   // new, replaced or truncated: start over
        s = state.files[src] = {ino: st.ino, offset: 0, dst};
        fs.mkdirSync(path.dirname(dst), {recursive: true});
        fs.writeFileSync(dst, '');
    }
    if (st.size === s.offset)
        return;
    const fd = fs.openSync(src, 'r'), buf = Buffer.alloc(CHUNK);
    const lines = [];
    let pos = s.offset, carry = Buffer.alloc(0);   // bytes, not text: a chunk can end mid-character
    try {
        while (pos < st.size) {
            const n = fs.readSync(fd, buf, 0, Math.min(CHUNK, st.size - pos), pos);
            if (n <= 0)
                break;
            pos += n;
            const chunk = Buffer.concat([carry, buf.subarray(0, n)]);
            const cut = chunk.lastIndexOf(10);   // '\n' is never part of a multi-byte character
            if (cut < 0) { carry = chunk; continue; }
            for (const line of chunk.toString('utf8', 0, cut).split('\n')) {
                const l = slim(line);
                if (l)
                    lines.push(l);
            }
            carry = Buffer.from(chunk.subarray(cut + 1));
        }
    } finally { fs.closeSync(fd); }
    // an unfinished last line stays unread until it ends in a newline
    s.offset = pos - carry.length;
    if (lines.length)
        fs.appendFileSync(dst, lines.join('\n') + '\n');
}

for (const root of roots)
    walk(root, '', root);
for (const [src, s] of Object.entries(state.files)) {   // transcripts that were deleted: drop their mirror too
    if (!seen.has(src)) {
        fs.rmSync(s.dst, {force: true});
        delete state.files[src];
    }
}
fs.mkdirSync(path.dirname(statePath), {recursive: true});
fs.writeFileSync(statePath + '.tmp', JSON.stringify(state));
fs.renameSync(statePath + '.tmp', statePath);
process.stdout.write(out + '\n');
