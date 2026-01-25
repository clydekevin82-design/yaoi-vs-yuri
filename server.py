#!/usr/bin/env python3
from http.server import HTTPServer, SimpleHTTPRequestHandler
import json
import os
from urllib.parse import urlparse, parse_qs

DATA_FILE = 'clicks.json'

# Initialize data file if it doesn't exist
if not os.path.exists(DATA_FILE):
    with open(DATA_FILE, 'w') as f:
        json.dump({'yaoi': 0, 'yuri': 0, 'voters': {}}, f)

class ClickHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        # Serve files from the public directory
        super().__init__(*args, directory='public', **kwargs)

    def _read_data(self):
        with open(DATA_FILE, 'r') as f:
            return json.load(f)

    def _write_data(self, data):
        with open(DATA_FILE, 'w') as f:
            json.dump(data, f, indent=2)

    def do_GET(self):
        parsed_path = urlparse(self.path)

        # Return counts
        if parsed_path.path == '/api/counts':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()

            data = self._read_data()
            # Only expose counts, not raw voters map
            resp = {'yaoi': data.get('yaoi', 0), 'yuri': data.get('yuri', 0)}
            self.wfile.write(json.dumps(resp).encode())
            return

        # Check whether a fingerprint has already voted
        if parsed_path.path.startswith('/api/check/'): 
            fp = parsed_path.path.split('/')[-1]
            data = self._read_data()
            voters = data.get('voters', {})

            if fp in voters:
                resp = {'voted': True, 'choice': voters[fp]}
            else:
                resp = {'voted': False}

            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(resp).encode())
            return

        # Serve static files
        super().do_GET()

    def do_POST(self):
        parsed_path = urlparse(self.path)

        # Endpoint to record a click with fingerprint protection
        if parsed_path.path.startswith('/api/click/'): 
            click_type = parsed_path.path.split('/')[-1]

            if click_type not in ['yaoi', 'yuri']:
                self.send_response(400)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid type'}).encode())
                return

            # Read request body
            content_length = int(self.headers.get('Content-Length', 0))
            body = self.rfile.read(content_length).decode() if content_length else ''
            try:
                payload = json.loads(body) if body else {}
            except Exception:
                payload = {}

            fingerprint = payload.get('fingerprint')
            if not fingerprint:
                # Require a fingerprint to enforce one-vote-per-person
                self.send_response(400)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Missing fingerprint'}).encode())
                return

            data = self._read_data() 
            voters = data.setdefault('voters', {})

            if fingerprint in voters:
                # Already voted
                self.send_response(403)
                self.send_header('Content-type', 'application/json')
                self.send_header('Access-Control-Allow-Origin', '*')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Already voted', 'choice': voters[fingerprint], 'yaoi': data.get('yaoi', 0), 'yuri': data.get('yuri', 0)}).encode())
                return

            # Increment count and record voter
            data[click_type] = data.get(click_type, 0) + 1
            voters[fingerprint] = click_type

            self._write_data(data)

            # Respond with counts
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            resp = {'yaoi': data.get('yaoi', 0), 'yuri': data.get('yuri', 0)}
            self.wfile.write(json.dumps(resp).encode())
            return

        # Admin reset endpoint to clear votes and voters
        if parsed_path.path == '/api/reset':
            # Reset counts to zero and clear voter list
            data = {'yaoi': 0, 'yuri': 0, 'voters': {}}
            self._write_data(data)

            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps({'message': 'Reset complete', 'yaoi': 0, 'yuri': 0}).encode())
            return

        # Unknown POST
        self.send_response(404)
        self.end_headers()


def run(server_class=HTTPServer, handler_class=ClickHandler):
    port = int(os.environ.get('PORT', 3000))
    server_address = ('', port)
    httpd = server_class(server_address, handler_class)
    print(f'Server running on http://localhost:{port}')
    print('Press Ctrl+C to stop the server')
    httpd.serve_forever()


if __name__ == '__main__':
    run()
