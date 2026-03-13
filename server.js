const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = 3000;
const DATA_DIR = __dirname;

// 获取当天日期字符串（格式：YYYYMMDD）
function getCurrentDateStr() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

// 获取前一天日期字符串
function getPreviousDateStr(dateStr) {
    // 手动解析 YYYYMMDD 格式的日期字符串
    const year = parseInt(dateStr.substring(0, 4));
    const month = parseInt(dateStr.substring(4, 6));
    const day = parseInt(dateStr.substring(6, 8));
    
    const date = new Date(year, month - 1, day);
    date.setDate(date.getDate() - 1);
    
    const prevYear = date.getFullYear();
    const prevMonth = String(date.getMonth() + 1).padStart(2, '0');
    const prevDay = String(date.getDate()).padStart(2, '0');
    return `${prevYear}${prevMonth}${prevDay}`;
}

// 查找最新的日期文件
function findLatestFile() {
    let today = getCurrentDateStr();
    let dateToCheck = today;
    
    // 最多往前找 365 天（根据规范要求）
    for (let i = 0; i < 365; i++) {
        const filename = `${dateToCheck}.json`;
        const filepath = path.join(DATA_DIR, filename);
        
        if (fs.existsSync(filepath)) {
            try {
                const content = fs.readFileSync(filepath, 'utf8');
                const data = JSON.parse(content);
                
                // 验证是否包含有效业务数据（根据规范）
                const hasValidData = (data.products && data.products.length > 0) || 
                                   (data.accessories && data.accessories.length > 0);
                
                if (hasValidData) {
                    console.log(`[${new Date().toLocaleString()}] 找到有效数据文件：${filename}`);
                    return {
                        exists: true,
                        date: dateToCheck,
                        filename: filename,
                        filepath: filepath
                    };
                } else {
                    console.log(`[${new Date().toLocaleString()}] 跳过空文件或无效数据文件：${filename}`);
                }
            } catch (error) {
                console.log(`[${new Date().toLocaleString()}] 文件 ${filename} 格式错误，跳过：${error.message}`);
            }
        }
        
        dateToCheck = getPreviousDateStr(dateToCheck);
    }
    
    console.log(`[${new Date().toLocaleString()}] 未找到任何历史数据文件`);
    return {
        exists: false,
        date: today,
        filename: `${today}.json`,
        filepath: path.join(DATA_DIR, `${today}.json`)
    };
}

const server = http.createServer((req, res) => {
    // 设置 CORS 允许跨域
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
    }
    
    // 处理静态文件请求（HTML、JS、CSS）
    if (req.method === 'GET' && req.url !== '/api/data' && req.url !== '/api/save') {
        let filePath = path.join(DATA_DIR, req.url === '/' ? '/index.html' : req.url);
        
        const extname = path.extname(filePath);
        let contentType = 'text/html';
        
        switch (extname) {
            case '.js':
                contentType = 'application/javascript';
                break;
            case '.css':
                contentType = 'text/css';
                break;
            case '.json':
                contentType = 'application/json';
                break;
        }
        
        fs.readFile(filePath, (err, content) => {
            if (err) {
                res.writeHead(404);
                res.end('文件不存在');
            } else {
                res.writeHead(200, {'Content-Type': contentType});
                res.end(content);
            }
        });
        return;
    }
    
    // API: 获取数据
    if (req.method === 'GET' && req.url === '/api/data') {
        const latestFile = findLatestFile();
        
        if (latestFile.exists) {
            fs.readFile(latestFile.filepath, 'utf8', (err, data) => {
                if (err) {
                    res.writeHead(500);
                    res.end(JSON.stringify({error: '读取文件失败'}));
                } else {
                    res.writeHead(200, {'Content-Type': 'application/json'});
                    res.end(data);
                }
            });
        } else {
            res.writeHead(200, {'Content-Type': 'application/json'});
            res.end(JSON.stringify({
                products: [],
                accessories: [],
                stockRecords: []
            }));
        }
        return;
    }
    
    // API: 保存数据
    if (req.method === 'POST' && req.url === '/api/save') {
        let body = '';
        
        req.on('data', chunk => {
            body += chunk.toString();
        });
        
        req.on('end', () => {
            try {
                const data = JSON.parse(body);
                const today = getCurrentDateStr();
                const filename = `${today}.json`;
                const filepath = path.join(DATA_DIR, filename);
                
                // 添加最后更新时间
                data.lastUpdated = new Date().toLocaleString('zh-CN');
                
                // 写入文件
                fs.writeFile(filepath, JSON.stringify(data, null, 2), 'utf8', (err) => {
                    if (err) {
                        res.writeHead(500);
                        res.end(JSON.stringify({error: '写入文件失败', message: err.message}));
                    } else {
                        console.log(`[${new Date().toLocaleString()}] 数据已保存到 ${filename}`);
                        res.writeHead(200, {'Content-Type': 'application/json'});
                        res.end(JSON.stringify({
                            success: true,
                            filename: filename,
                            message: `数据已保存到 ${filename}`
                        }));
                    }
                });
            } catch (error) {
                res.writeHead(400);
                res.end(JSON.stringify({error: 'JSON 格式错误', message: error.message}));
            }
        });
        return;
    }
    
    // 默认 404
    res.writeHead(404);
    res.end('Not Found');
});

// 获取本机 IP 地址
function getLocalIP() {
    const os = require('os');
    const interfaces = os.networkInterfaces();
    
    for (let name in interfaces) {
        for (let network of interfaces[name]) {
            // 选择 IPv4 且非内部网络的地址
            if (network.family === 'IPv4' && !network.internal) {
                return network.address;
            }
        }
    }
    return null;
}

server.listen(PORT, '0.0.0.0', () => {
    const localIp = getLocalIP();
    const localhostUrl = `http://localhost:${PORT}`;
    const networkUrl = localIp ? `http://${localIp}:${PORT}` : '不可用';
    
    console.log(`
╔════════════════════════════════════════════════════════╗
║          📦 仓库管理系统 - 本地服务器                    ║
╠════════════════════════════════════════════════════════╣
║  服务器已启动！                                         ║
║  本地访问：${localhostUrl}                      ║
║  局域网访问：${networkUrl}              ║
║  数据目录：${DATA_DIR}                         ║
║                                                        ║
║  按 Ctrl+C 停止服务器                                   ║
║  提示：局域网内的其他设备可通过 IP 地址访问               ║
╚════════════════════════════════════════════════════════╝
    `);
    
    // 自动在默认浏览器中打开
    console.log('正在打开浏览器...');
    
    // 使用 start 命令在 Windows 上打开默认浏览器
    const { exec } = require('child_process');
    exec(`start ${localhostUrl}`);
});
