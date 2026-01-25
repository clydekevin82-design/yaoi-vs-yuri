from flask import Flask, jsonify, request, send_from_directory
import json
import os

app = Flask(__name__, static_folder='public')
DATA_FILE = 'clicks.json'

# Initialize data file if it doesn't exist
if not os.path.exists(DATA_FILE):
    with open(DATA_FILE, 'w') as f:
        json.dump({'yaoi': 0, 'yuri': 0}, f)

@app.route('/')
def index():
    return send_from_directory('public', 'index.html')

@app.route('/api/counts', methods=['GET'])
def get_counts():
    with open(DATA_FILE, 'r') as f:
        data = json.load(f)
    return jsonify(data)

@app.route('/api/click/<click_type>', methods=['POST'])
def increment_count(click_type):
    if click_type not in ['yaoi', 'yuri']:
        return jsonify({'error': 'Invalid type'}), 400
    
    with open(DATA_FILE, 'r') as f:
        data = json.load(f)
    
    data[click_type] += 1
    
    with open(DATA_FILE, 'w') as f:
        json.dump(data, f, indent=2)
    
    return jsonify(data)

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=3000)
