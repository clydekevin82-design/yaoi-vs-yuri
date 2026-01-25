#!/usr/bin/env python3
from http.server import HTTPServer, SimpleHTTPRequestHandler
import json
import os
from urllib.parse import urlparse, parse_qs

DATA_FILE = 'clicks.json'

# Initialize data file if it doesn't exist
if not os.path.exists(DATA_FILE):
    with open(DATA_FILE, 'w') as f:
        json.dump({'yaoi': 0, 'yuri': 0}, f)

class ClickHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        # Set the directory to serve files from
        super().__init__(*args, directory='public', **kwargs)
    
    def do_GET(self):
        parsed_path = urlparse(self.path)
        
        if parsed_path.path == '/api/counts':
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            
            with open(DATA_FILE, 'r') as f:
                data = json.load(f)
            
            self.wfile.write(json.dumps(data).encode())
        else:
            # Serve static files
            super().do_GET()
    
    def do_POST(self):
        parsed_path = urlparse(self.path)
        
        if parsed_path.path.startswith('/api/click/'):
            click_type = parsed_path.path.split('/')[-1]
            
            if click_type not in ['yaoi', 'yuri']:
                self.send_response(400)
                self.send_header('Content-type', 'application/json')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid type'}).encode())
                return
            
            # Read current data
            with open(DATA_FILE, 'r') as f:
                data = json.load(f)
            
            # Increment count
            data[click_type] += 1
            
            # Write updated data
            with open(DATA_FILE, 'w') as f:
                json.dump(data, f, indent=2)
            
            # Send response
            self.send_response(200)
            self.send_header('Content-type', 'application/json')
            self.send_header('Access-Control-Allow-Origin', '*')
            self.end_headers()
            self.wfile.write(json.dumps(data).encode())
        else:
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
