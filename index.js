import dotenv from 'dotenv';

dotenv.config();

import { initializeServices, checkService, sendHourlyReport } from './monitor.js';

const WEBHOOK_URL = process.env.DISCORD_STATUS_WEBHOOK_URL;
const CHECK_INTERVAL = parseInt(process.env.CHECK_INTERVAL_MS, 10);

export const servicesState = {};

function main() {
    if (!WEBHOOK_URL || !CHECK_INTERVAL) {
      console.error("Критическая ошибка: не заданы WEBHOOK_URL или CHECK_INTERVAL в .env");
      return;
    }
  
    initializeServices();
  
    console.log(`Запуск цикла проверки каждые ${CHECK_INTERVAL / 1000} секунд...`);
    setInterval(() => {
        Object.keys(servicesState).forEach(checkService);
    }, CHECK_INTERVAL);
  
    console.log("Планировщик ежечасных отчетов запущен.");
    setInterval(sendHourlyReport, 3600000);
  
    Object.keys(servicesState).forEach(checkService);
  }
  
  main();