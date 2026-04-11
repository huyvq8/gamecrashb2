import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from './config.js';
import { createRNG } from './rng.js';
import { GameService } from './gameService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const frontendDir = path.resolve(__dirname, '../frontend');

const config = loadConfig();
const rng = createRNG(config.rng.mode, config.rng.seed);
const game = new GameService(config, rng);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');

  if (req.method === 'GET' && url.pathname === '/api/v1/game/config') {
    return sendJson(res, 200, {
      door_count: config.door_count,
      theme: config.theme,
      max_steps: config.max_steps,
      min_safe_before_cashout: config.min_safe_before_cashout,
      reward_multipliers_by_safe_step: config.reward_multipliers_by_safe_step
    });
  }

  if (req.method === 'POST' && url.pathname === '/api/v1/game/start_round') {
    const body = await readJson(req);
    const sessionId = String(body.session_id || 'local-session');
    return sendJson(res, 200, game.startRound(sessionId));
  }

  if (req.method === 'POST' && url.pathname === '/api/v1/game/choose_door') {
    const body = await readJson(req);
    const response = game.chooseDoor(String(body.session_id || ''), String(body.round_id || ''), Number(body.door_index));
    return sendGameResponse(res, response);
  }

  if (req.method === 'POST' && url.pathname === '/api/v1/game/cashout') {
    const body = await readJson(req);
    const response = game.cashout(String(body.session_id || ''), String(body.round_id || ''));
    return sendGameResponse(res, response);
  }

  return serveStatic(url.pathname, res);
});

function sendGameResponse(res, payload) {
  if (!payload.error_code) return sendJson(res, 200, payload);
  if (payload.error_code === 'INVALID_INPUT') return sendJson(res, 400, payload);
  if (payload.error_code === 'ROUND_NOT_FOUND') return sendJson(res, 404, payload);
  return sendJson(res, 409, payload);
}

function sendJson(res, code, payload) {
  res.writeHead(code, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(payload));
}

function pickContentType(filePath) {
  if (filePath.endsWith('.css')) return 'text/css';
  if (filePath.endsWith('.js')) return 'application/javascript';
  if (filePath.endsWith('.svg')) return 'image/svg+xml; charset=utf-8';
  if (filePath.endsWith('.png')) return 'image/png';
  if (filePath.endsWith('.jpg') || filePath.endsWith('.jpeg')) return 'image/jpeg';
  if (filePath.endsWith('.webp')) return 'image/webp';
  if (filePath.endsWith('.ico')) return 'image/x-icon';
  if (filePath.endsWith('.json')) return 'application/json';
  if (filePath.endsWith('.woff2')) return 'font/woff2';
  return 'text/html; charset=utf-8';
}

function readJson(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        resolve({});
      }
    });
  });
}

function serveStatic(pathname, res) {
  const filePath = pathname === '/' ? path.join(frontendDir, 'index.html') : path.join(frontendDir, pathname);
  if (!filePath.startsWith(frontendDir)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404);
      res.end('Not found');
      return;
    }
    const contentType = pickContentType(filePath);
    res.writeHead(200, { 'Content-Type': contentType });
    res.end(data);
  });
}

const port = Number(process.env.PORT || 3000);
server.listen(port, () => {
  console.log(`Doorbox MVP running at http://localhost:${port}`);
});
