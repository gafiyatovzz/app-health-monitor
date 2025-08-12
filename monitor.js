import axios from 'axios';
import dotenv from 'dotenv';
import fs from 'fs';
import { servicesState } from './index.js';
import { formatDuration } from './utils.js';

dotenv.config();

const WEBHOOK_URL = process.env.DISCORD_STATUS_WEBHOOK_URL;
const REQUEST_TIMEOUT = parseInt(process.env.REQUEST_TIMEOUT_MS, 10);
const CONFIG_PATH = './config.json';
// const CONFIG_PATH = './__test__/config.test.json';


/**
 * Отправляет уведомление в Discord.
 * @param {object} embed - Готовый объект embed.
 */
export async function notifyDiscord(embed) {
  if (!WEBHOOK_URL) return;
  try {
    await axios.post(WEBHOOK_URL, { embeds: [embed] });
  } catch (error) {
    console.error(`Ошибка отправки уведомления в Discord: ${error.message}`);
  }
}

/**
 * Инициализирует состояние для каждого сервиса из конфига.
 */
export function initializeServices() {
  const servicesConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
  const now = Date.now();
  
  for (const service of servicesConfig) {
    servicesState[service.name] = {
      config: service,
      status: 'unknown',
      lastDownTime: null,
      totalUptime: 0,
      totalDowntime: 0,
      lastChecked: now,
    };
  }
  console.log(`Инициализировано ${Object.keys(servicesState).length} сервисов для мониторинга.`);
}

/**
 * Основная функция проверки одного сервиса.
 * @param {string} serviceName - Имя сервиса из хранилища состояния.
 */
export async function checkService(serviceName) {
  const state = servicesState[serviceName];
  const { config } = state;
  const now = Date.now();
  const timeSinceLastCheck = now - state.lastChecked;
  state.lastChecked = now;

  let isUp = false;
  let errorMessage = '';
  let isServerError = false; // Флаг для определения серверной ошибки (5xx)

  try {
    await axios({
      method: config.method,
      url: config.url,
      data: config.body || undefined,
      timeout: REQUEST_TIMEOUT,
    });
    isUp = true;
  } catch (error) {
    errorMessage = error.message;
    
    // Проверяем, является ли ошибка серверной (5xx)
    if (error.response && error.response.status >= 500 && error.response.status < 600) {
      isServerError = true;
    }
  }

  if (state.status === 'up') {
    state.totalUptime += timeSinceLastCheck;
  } else if (state.status === 'down') {
    state.totalDowntime += timeSinceLastCheck;
  }

  // Отправляем уведомление о падении только при серверных ошибках (5xx)
  if (!isUp && isServerError && state.status !== 'down') {
    state.status = 'down';
    state.lastDownTime = now;
    
    console.log(`[DOWN] Сервис ${serviceName} упал. Причина: ${errorMessage}`);
    const embed = {
      title: `🔴 Сервис упал: ${serviceName}`,
      description: `Сервис по адресу \`${config.url}\` стал недоступен.\n**Причина:** \`${errorMessage}\``,
      color: 15158332,
      timestamp: new Date(now).toISOString(),
    };
    await notifyDiscord(embed);
  } else if (!isUp && !isServerError) {
    // Для не-серверных ошибок только логируем, но не меняем статус на 'down'
    console.log(`[WARNING] Сервис ${serviceName} недоступен (не серверная ошибка). Причина: ${errorMessage}`);
  }

  if (isUp && state.status === 'down') {
    const downtimeDuration = now - state.lastDownTime;
    state.status = 'up';
    
    console.log(`[UP] Сервис ${serviceName} восстановлен. Время простоя: ${formatDuration(downtimeDuration)}`);
    const embed = {
      title: `✅ Сервис восстановлен: ${serviceName}`,
      description: `Сервис снова в строю!\n**Общее время недоступности:** \`${formatDuration(downtimeDuration)}\``,
      color: 3066993,
      timestamp: new Date(now).toISOString(),
    };
    await notifyDiscord(embed);
  }
  
  if (isUp && state.status !== 'up') {
      state.status = 'up';
      console.log(`[OK] Сервис ${serviceName} доступен.`);
  }
}

/**
 * Отправляет ежечасный отчет о доступности.
 */
export async function sendHourlyReport() {
    const now = Date.now();
    const fields = Object.entries(servicesState).map(([name, state]) => {
        const timeSinceLastCheck = now - state.lastChecked;
        if (state.status === 'up') state.totalUptime += timeSinceLastCheck;
        if (state.status === 'down') state.totalDowntime += timeSinceLastCheck;
        state.lastChecked = now;

        const totalTime = state.totalUptime + state.totalDowntime;
        const uptimePercentage = totalTime > 0 ? ((state.totalUptime / totalTime) * 100).toFixed(2) : '100.00';
        
        return {
            name: `${state.status === 'up' ? '✅' : '🔴'} ${name}`,
            value: `**Аптайм:** ${uptimePercentage}% (\`${formatDuration(state.totalUptime)}\`)`,
            inline: false,
        };
    });

    const embed = {
        title: '📊 Ежечасный отчет по статусу сервисов',
        color: 5814783,
        fields,
        timestamp: new Date(now).toISOString(),
        footer: { text: 'Uptime Monitor' },
    };

    console.log("Отправка ежечасного отчета...");
    await notifyDiscord(embed);
}

