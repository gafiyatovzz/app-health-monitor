import http from 'http';
import fs from 'fs';
import readline from 'readline';

const CONFIG_PATH = './__test__/config.test.json';
const PORT = 3000;

const serviceStatuses = {};

const servicesConfig = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));
servicesConfig.forEach(service => {
    const path = new URL(service.url).pathname;
    serviceStatuses[path] = {
        status: 'up',
        name: service.name,
    };
});

const server = http.createServer((req, res) => {
    const path = req.url;
    const service = serviceStatuses[path];

    if (!service) {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('Endpoint not found');
        return;
    }

    if (service.status === 'up') {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        res.end(`Service '${service.name}' is running OK.`);
    } else {
        res.writeHead(503, { 'Content-Type': 'text/plain' });
        res.end(`Service '${service.name}' is temporarily unavailable.`);
    }
});

server.listen(PORT, () => {
    console.log(`✅ Тестовый сервер запущен на http://localhost:${PORT}`);
    console.log('Эмулируемые эндпоинты:');
    Object.keys(serviceStatuses).forEach(path => console.log(`  - ${path}`));
    promptUser();
});


const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

function displayMenu() {
    console.log('\n--- Меню управления тестовым сервером ---');
    servicesConfig.forEach((service, index) => {
        const path = new URL(service.url).pathname;
        const status = serviceStatuses[path].status.toUpperCase();
        const statusIcon = status === 'UP' ? '✅' : '🔴';
        console.log(`${index + 1}. ${service.name} (Статус: ${statusIcon} ${status})`);
    });
    console.log('0. Выход');
}

function promptUser() {
    displayMenu();
    rl.question('Выберите сервис для имитации падения (введите номер): ', (serviceIndex) => {
        const index = parseInt(serviceIndex, 10) - 1;

        if (isNaN(index)) {
            console.log('Неверный ввод. Пожалуйста, введите номер.');
            promptUser();
            return;
        }

        if (index === -1) {
            rl.close();
            server.close();
            console.log('Тестовый сервер остановлен.');
            return;
        }

        if (index < 0 || index >= servicesConfig.length) {
            console.log('Такого сервиса нет в списке.');
            promptUser();
            return;
        }

        const service = servicesConfig[index];
        const path = new URL(service.url).pathname;

        rl.question(`На сколько секунд "уронить" сервис "${service.name}"? `, (seconds) => {
            const duration = parseInt(seconds, 10) * 1000;
            if (isNaN(duration) || duration <= 0) {
                console.log('Неверная длительность.');
                promptUser();
                return;
            }

            console.log(`\n🔴 Сервис "${service.name}" теперь НЕДОСТУПЕН на ${seconds} секунд.`);
            serviceStatuses[path].status = 'down';

            setTimeout(() => {
                console.log(`\n✅ Сервис "${service.name}" снова ДОСТУПЕН.`);
                serviceStatuses[path].status = 'up';
            }, duration);
            
            promptUser();
        });
    });
}