"""Kinyarwanda speech to text, for the voice button.

POST /text   the sound file as the body, with "Authorization: Bearer SPEECH_TOKEN"  ->  {"text": "..."}
GET  /health

A recording stays in memory only while it is read. Nothing is saved or written to the log.
"""
import hmac, json, os, subprocess, threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import numpy as np
import onnxruntime
from transformers import SeamlessM4TFeatureExtractor

HERE = os.environ.get('MODEL_DIR', '/model')
TOKEN = os.environ['SPEECH_TOKEN']
MAX_BYTES = 1_000_000
MAX_SECONDS = 30

options = onnxruntime.SessionOptions()
options.intra_op_num_threads = os.cpu_count() or 2
model = onnxruntime.InferenceSession(f'{HERE}/model.int8.onnx', options)
features = SeamlessM4TFeatureExtractor.from_pretrained(HERE)
with open(f'{HERE}/vocab.txt', encoding='utf-8') as file:
    vocab = [line.rsplit(' ', 1)[0] for line in file.read().split('\n') if line]
# One at a time uses all processors; the others wait a little.
turn = threading.Semaphore(1)


def decode(sound: bytes) -> np.ndarray:
    # A file in memory, because ffmpeg must jump around in it: a phone writes the index of an MP4 at the end.
    file = os.memfd_create('sound')
    try:
        with os.fdopen(os.dup(file), 'wb') as out:
            out.write(sound)
        # The format list keeps ffmpeg away from playlists and other files that point elsewhere.
        pcm = subprocess.run(
            ['ffmpeg', '-v', 'error', '-protocol_whitelist', 'file', '-format_whitelist', 'mov,mp4,matroska,webm,wav,ogg,mp3',
             '-i', f'/proc/self/fd/{file}', '-vn', '-t', str(MAX_SECONDS), '-ac', '1', '-ar', '16000', '-f', 's16le', 'pipe:1'],
            pass_fds=[file], stdin=subprocess.DEVNULL, capture_output=True, timeout=15, check=True).stdout
    finally:
        os.close(file)
    return np.frombuffer(pcm, np.int16).astype(np.float32) / 32768


def words(audio: np.ndarray) -> str:
    # Silence makes the model invent words.
    if audio.size < 16000 * 0.4 or np.abs(audio).max() < 0.01:
        return ''
    x = features(audio, sampling_rate=16000, return_tensors='np')['input_features'].astype(np.float32)
    ids = model.run(None, {'features': x, 'features_lens': np.array([x.shape[1]], np.int64)})[0][0].argmax(-1)
    letters = [vocab[k] for n, k in enumerate(ids) if n == 0 or k != ids[n - 1]]
    return ' '.join(''.join(c for c in letters if c[0] != '<' and c != '[UNK]').replace('▁', ' ').split())


class Handler(BaseHTTPRequestHandler):
    timeout = 20

    def answer(self, status: int, body: dict):
        data = json.dumps(body, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(data)))
        self.send_header('Connection', 'close')
        self.end_headers()
        self.wfile.write(data)
        self.close_connection = True

    def do_GET(self):
        self.answer(200, {'ok': True}) if self.path == '/health' else self.answer(404, {'error': 'not found'})

    def do_POST(self):
        if self.path != '/text':
            return self.answer(404, {'error': 'not found'})
        given = self.headers.get('Authorization', '')
        if not hmac.compare_digest(given.encode(), f'Bearer {TOKEN}'.encode()):
            return self.answer(401, {'error': 'wrong token'})
        try:
            size = int(self.headers.get('Content-Length', ''))
        except ValueError:
            size = 0
        if not 0 < size <= MAX_BYTES:
            return self.answer(413, {'error': 'too large or empty'})
        sound = self.rfile.read(size)
        if not turn.acquire(timeout=12):
            return self.answer(503, {'error': 'busy'})
        try:
            self.answer(200, {'text': words(decode(sound))})
        except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
            self.answer(422, {'error': 'cannot read this sound'})
        finally:
            turn.release()

    def log_message(self, format, *args):
        pass


if __name__ == '__main__':
    print('ready', flush=True)
    ThreadingHTTPServer(('', int(os.environ.get('PORT', '8080'))), Handler).serve_forever()
