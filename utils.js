/**
 * Форматирует время из миллисекунд в читаемый формат (ч:м:с).
 * @param {number} ms - Время в миллисекундах.
 */
export function formatDuration(ms) {
    if (ms < 0) ms = -ms;
    const time = {
      d: Math.floor(ms / 86400000),
      h: Math.floor(ms / 3600000) % 24,
      m: Math.floor(ms / 60000) % 60,
      s: Math.floor(ms / 1000) % 60,
    };
    return Object.entries(time)
      .filter(val => val[1] !== 0)
      .map(([key, val]) => `${val}${key}`)
      .join(' ');
  }
  