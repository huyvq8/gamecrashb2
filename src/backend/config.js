import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function loadConfig() {
  const configPath = path.resolve(__dirname, '../../config/game.config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const config = JSON.parse(raw);
  validateConfig(config);
  return config;
}

function validateConfig(config) {
  if (config.trap_probabilities_by_step.length !== config.max_steps) {
    throw new Error('Invalid config: trap_probabilities_by_step length must equal max_steps');
  }
  if (config.reward_multipliers_by_safe_step.length !== config.max_steps) {
    throw new Error('Invalid config: reward_multipliers_by_safe_step length must equal max_steps');
  }
  if (config.theme.door_labels.length !== config.door_count) {
    throw new Error('Invalid config: theme.door_labels length must equal door_count');
  }
}
