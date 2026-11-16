#!/usr/bin/env python3
"""dev/perf/serve-whatif.py: serve the game folder with small edits applied IN MEMORY, to try a fix's effect
before anyone writes it. No file on disk is changed.

    python3 dev/perf/serve-whatif.py 8918 nowarm          (run from the repo root)
    node dev/perf/measure.mjs --url http://127.0.0.1:8918/ --gfx ultra --out /tmp/nowarm.json

Edits (give any number of names after the port):
    nowarm    the warm-up render at the end of loading draws only what the camera can see, instead of
              switching culling off and pushing every mesh and texture in the world to the graphics card
    shadow2k  Ultra uses a 2048 shadow map instead of 4096
    gzip      answer with gzip (roughly what Vercel's brotli does to the transfer size; for throttled runs)
    bundle=<file>   serve <file> (one bundled, minified main.js made with esbuild, see docs/perf-baseline.md)
              at /src/gfx/main.bundle.js and point boot.js at it. It sits in src/gfx/ because two texture
              paths in the game are written relative to a file in that folder.

Each edit must match its text exactly once, or the server stops: that is how you find out the game moved on.
"""
import gzip
import http.server
import os
import sys

EDITS = {
    'nowarm': ('src/main.js',
               "scene.traverse(o => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });",
               "/* what-if: culling left on for the warm-up render */"),
    'shadow2k': ('src/gfx/settings.js',
                 "ultra:  { shadowSize: 4096,",
                 "ultra:  { shadowSize: 2048,"),
}

port = int(sys.argv[1]) if len(sys.argv) > 1 else 8918
names = sys.argv[2:]
use_gzip = 'gzip' in names
patched = {}
bundle = None
for n in names:
    if n == 'gzip':
        continue
    if n.startswith('bundle='):
        bundle = open(n.split('=', 1)[1], 'rb').read()
        boot = open('src/boot.js', encoding='utf8').read()
        if boot.count("import('./main.js')") != 2:
            sys.exit("bundle: expected import('./main.js') twice in src/boot.js")
        patched['src/boot.js'] = boot.replace("import('./main.js')", "import('./gfx/main.bundle.js')")
        print('bundle served at /src/gfx/main.bundle.js')
        continue
    path, old, new = EDITS[n]
    text = patched.get(path) or open(path, encoding='utf8').read()
    if text.count(old) != 1:
        sys.exit(f"edit '{n}': expected its text exactly once in {path}, found {text.count(old)}")
    patched[path] = text.replace(old, new)
    print(f"edit '{n}' applied to {path} (in memory)")


class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'

    def log_message(self, *a):
        pass

    def do_GET(self):
        rel = self.path.split('?')[0].lstrip('/') or 'index.html'
        body = None
        if rel == 'src/gfx/main.bundle.js' and bundle is not None:
            body = bundle
        elif rel in patched:
            body = patched[rel].encode('utf8')
        elif use_gzip and rel.endswith(('.js', '.html', '.json', '.webmanifest')) and os.path.isfile(rel):
            body = open(rel, 'rb').read()
        if body is None:
            return super().do_GET()
        ctype = self.guess_type(rel)
        self.send_response(200)
        if use_gzip:
            body = gzip.compress(body, 6)
            self.send_header('Content-Encoding', 'gzip')
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)


http.server.ThreadingHTTPServer(('127.0.0.1', port), Handler).serve_forever()
