// 测试日期解析和文件查找逻辑
const fs = require('fs');
const path = require('path');

// 获取当天日期字符串（格式：YYYYMMDD）
function getCurrentDateStr() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}${month}${day}`;
}

// 获取前一天日期字符串（修复后的版本）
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

console.log('\n========================================');
console.log('  日期解析和文件查找逻辑测试');
console.log('========================================\n');

// 测试 1: 日期解析功能
console.log('【测试 1】日期解析功能测试：');
console.log('----------------------------------------');
const today = getCurrentDateStr();
console.log(`今天日期：${today}`);

let testDate = today;
for (let i = 0; i < 5; i++) {
    const prevDate = getPreviousDateStr(testDate);
    console.log(`  ${testDate} 的前一天是：${prevDate}`);
    testDate = prevDate;
}

// 测试跨月、跨年
console.log('\n【边界测试】跨月、跨年：');
console.log('----------------------------------------');
const testCases = ['20260301', '20260101', '20250301'];
testCases.forEach(date => {
    const prev = getPreviousDateStr(date);
    console.log(`  ${date} 的前一天是：${prev}`);
});

// 测试 2: 文件查找逻辑
console.log('\n【测试 2】数据文件查找逻辑：');
console.log('----------------------------------------');
const DATA_DIR = __dirname;
let dateToCheck = today;
let foundFile = false;

console.log(`从 ${today} 开始向前查找最多 30 天...\n`);

for (let i = 0; i < 30; i++) {
    const filename = `${dateToCheck}.json`;
    const filepath = path.join(DATA_DIR, filename);
    
    if (fs.existsSync(filepath)) {
        try {
            const content = fs.readFileSync(filepath, 'utf8');
            const data = JSON.parse(content);
            
            const hasValidData = (data.products && data.products.length > 0) || 
                               (data.accessories && data.accessories.length > 0);
            
            if (hasValidData) {
                console.log(`✅ [第${i+1}天] 找到有效文件：${filename}`);
                console.log(`   - 产品数：${data.products ? data.products.length : 0}`);
                console.log(`   - 配件数：${data.accessories ? data.accessories.length : 0}`);
                console.log(`   - 记录数：${data.stockRecords ? data.stockRecords.length : 0}`);
                foundFile = true;
                break;
            } else {
                console.log(`⚠️  [第${i+1}天] 跳过空文件：${filename}`);
            }
        } catch (error) {
            console.log(`❌ [第${i+1}天] 文件损坏：${filename} - ${error.message}`);
        }
    } else {
        console.log(`   [第${i+1}天] 文件不存在：${filename}`);
    }
    
    dateToCheck = getPreviousDateStr(dateToCheck);
}

if (!foundFile) {
    console.log('\n⚠️  未找到任何有效的历史数据文件');
}

console.log('\n========================================');
console.log('  测试完成！');
console.log('========================================\n');