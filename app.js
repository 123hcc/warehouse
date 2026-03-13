// 数据存储
let products = [];
let accessories = [];
let stockRecords = []; // 出入库记录

// 初始化
document.addEventListener('DOMContentLoaded', async function() {
    // 尝试从服务器加载最新数据
    const loaded = await loadLatestData();
    
    // 如果没有数据，使用示例数据
    if (!loaded) {
        loadSampleData();
        showNotification('首次使用，已加载示例数据');
    }
    
    renderProducts();
    renderAccessories();
    renderRecords();
    updateStats();
});

// 切换标签页
function switchTab(tab) {
    const tabs = document.querySelectorAll('.nav-tab');
    const pages = document.querySelectorAll('.page');
    
    tabs.forEach(t => t.classList.remove('active'));
    pages.forEach(p => p.classList.remove('active'));
    
    if (tab === 'product') {
        tabs[0].classList.add('active');
        document.getElementById('product-page').classList.add('active');
    } else if (tab === 'accessory') {
        tabs[1].classList.add('active');
        document.getElementById('accessory-page').classList.add('active');
    } else if (tab === 'records') {
        tabs[2].classList.add('active');
        document.getElementById('records-page').classList.add('active');
        renderRecords();
    }
}

// 渲染产品列表
function renderProducts(filterText = '') {
    const tbody = document.getElementById('product-table-body');
    tbody.innerHTML = '';
    
    const filtered = products.filter(p => 
        p.model.toLowerCase().includes(filterText.toLowerCase()) ||
        p.name.toLowerCase().includes(filterText.toLowerCase())
    );
    
    filtered.forEach(product => {
        // 向后兼容：处理 accessories 为 null、undefined、空数组或旧格式 ID 数组的情况
        let accessoryLinks = '';
        if (product.accessories && Array.isArray(product.accessories)) {
            accessoryLinks = product.accessories.map(accItem => {
                // 支持新格式（对象）和旧格式（纯 ID）
                let accId, quantity;
                if (typeof accItem === 'object' && accItem !== null) {
                    accId = accItem.accessoryId;
                    quantity = accItem.quantity || 1;
                } else {
                    // 旧格式：纯 ID 数字
                    accId = accItem;
                    quantity = 1;
                }
                
                const acc = accessories.find(a => a && a.id === accId);
                return acc ? `<span class="stock-link" onclick="switchTab('accessory');filterAccessories('${acc.model}')">${acc.model} ×${quantity}</span>` : '';
            }).join(', ');
        }
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${product.model}</td>
            <td>${product.name}</td>
            <td>
                <span class="${product.stock > 10 ? 'stock-in' : 'stock-out'}">${product.stock}</span>
            </td>
            <td>${accessoryLinks || '无'}</td>
            <td>
                <button class="btn btn-primary" style="padding: 5px 10px;" onclick="editProduct(${product.id})">编辑</button>
                <button class="btn btn-danger" style="padding: 5px 10px;" onclick="deleteProduct(${product.id})">删除</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 渲染配件列表
function renderAccessories(filterText = '') {
    const tbody = document.getElementById('accessory-table-body');
    tbody.innerHTML = '';
    
    const filtered = accessories.filter(a => 
        a.model.toLowerCase().includes(filterText.toLowerCase()) ||
        a.name.toLowerCase().includes(filterText.toLowerCase())
    );
    
    filtered.forEach(accessory => {
        // 查找使用该配件的产品（向后兼容）
        const relatedProducts = products.filter(p => {
            if (!p.accessories || !Array.isArray(p.accessories)) return false;
            return p.accessories.some(accItem => {
                // 支持新格式（对象）和旧格式（纯 ID）
                const accId = (typeof accItem === 'object' && accItem !== null) ? accItem.accessoryId : accItem;
                return accId === accessory.id;
            });
        }).map(p => ({
            model: p.model,
            name: p.name,
            stock: p.stock
        }));
        
        const relatedHtml = relatedProducts.length > 0 ? `
            <div class="related-products">
                ${relatedProducts.map(rp => `
                    <div class="related-product-item">
                        <span>${rp.model} - ${rp.name}</span>
                        <strong>库存：${rp.stock}</strong>
                    </div>
                `).join('')}
            </div>
        ` : '无';
        
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${accessory.model}</td>
            <td>${accessory.name}</td>
            <td>
                <span class="${accessory.stock > 10 ? 'stock-in' : 'stock-out'}">${accessory.stock}</span>
            </td>
            <td>${relatedHtml}</td>
            <td>
                <button class="btn btn-primary" style="padding: 5px 10px;" onclick="editAccessory(${accessory.id})">编辑</button>
                <button class="btn btn-danger" style="padding: 5px 10px;" onclick="deleteAccessory(${accessory.id})">删除</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

// 更新统计数据
function updateStats() {
    document.getElementById('product-total').textContent = products.length;
    document.getElementById('product-stock-total').textContent = products.reduce((sum, p) => sum + p.stock, 0);
    document.getElementById('accessory-total').textContent = accessories.length;
    document.getElementById('accessory-count').textContent = accessories.length;
    document.getElementById('accessory-stock-total').textContent = accessories.reduce((sum, a) => sum + a.stock, 0);
}

// 筛选产品
function filterProducts() {
    const text = document.getElementById('product-search').value;
    renderProducts(text);
}

// 筛选配件
function filterAccessories(text = null) {
    if (text === null) {
        text = document.getElementById('accessory-search').value;
    }
    renderAccessories(text);
}

// 打开产品弹窗
function openProductModal() {
    document.getElementById('product-modal-title').textContent = '新增产品';
    document.getElementById('product-form').reset();
    document.getElementById('product-id').value = '';
    
    // 填充配件选项
    const container = document.getElementById('accessory-quantity-container');
    container.innerHTML = '';
    accessories.forEach(acc => {
        const div = document.createElement('div');
        div.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f0f0f0;';
        div.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <input type="checkbox" id="acc-check-${acc.id}" value="${acc.id}" style="width: auto;">
                <label for="acc-check-${acc.id}" style="margin: 0; font-weight: normal;">${acc.model} - ${acc.name}</label>
            </div>
            <div style="display: flex; align-items: center; gap: 5px;">
                <label style="margin: 0; font-size: 13px;">数量:</label>
                <input type="number" id="acc-qty-${acc.id}" min="1" value="1" style="width: 60px; padding: 5px;" disabled>
            </div>
        `;
        container.appendChild(div);
        
        // 监听复选框变化
        const checkbox = div.querySelector(`#acc-check-${acc.id}`);
        const qtyInput = div.querySelector(`#acc-qty-${acc.id}`);
        checkbox.addEventListener('change', function() {
            qtyInput.disabled = !this.checked;
            if (!this.checked) {
                qtyInput.value = 1;
            }
        });
    });
    
    document.getElementById('product-modal').style.display = 'block';
}

// 编辑产品
function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;
    
    document.getElementById('product-modal-title').textContent = '编辑产品';
    document.getElementById('product-id').value = product.id;
    document.getElementById('product-model').value = product.model;
    document.getElementById('product-name').value = product.name;
    document.getElementById('product-stock').value = product.stock;
    
    // 选中关联配件并设置数量
    const container = document.getElementById('accessory-quantity-container');
    container.innerHTML = '';
    accessories.forEach(acc => {
        const div = document.createElement('div');
        div.style.cssText = 'display: flex; align-items: center; justify-content: space-between; padding: 8px 0; border-bottom: 1px solid #f0f0f0;';
        
        // 查找该配件的配置
        let isChecked = false;
        let quantity = 1;
        if (product.accessories) {
            const accItem = product.accessories.find(item => {
                const accId = typeof item === 'object' ? item.accessoryId : item;
                return accId === acc.id;
            });
            if (accItem) {
                isChecked = true;
                quantity = typeof accItem === 'object' ? accItem.quantity : 1;
            }
        }
        
        div.innerHTML = `
            <div style="display: flex; align-items: center; gap: 10px;">
                <input type="checkbox" id="acc-check-${acc.id}" value="${acc.id}" ${isChecked ? 'checked' : ''} style="width: auto;">
                <label for="acc-check-${acc.id}" style="margin: 0; font-weight: normal;">${acc.model} - ${acc.name}</label>
            </div>
            <div style="display: flex; align-items: center; gap: 5px;">
                <label style="margin: 0; font-size: 13px;">数量:</label>
                <input type="number" id="acc-qty-${acc.id}" min="1" value="${quantity}" style="width: 60px; padding: 5px;" ${!isChecked ? 'disabled' : ''}>
            </div>
        `;
        container.appendChild(div);
        
        // 监听复选框变化
        const checkbox = div.querySelector(`#acc-check-${acc.id}`);
        const qtyInput = div.querySelector(`#acc-qty-${acc.id}`);
        checkbox.addEventListener('change', function() {
            qtyInput.disabled = !this.checked;
            if (!this.checked) {
                qtyInput.value = 1;
            }
        });
    });
    
    document.getElementById('product-modal').style.display = 'block';
}

// 删除产品
function deleteProduct(id) {
    if (confirm('确定要删除这个产品吗？')) {
        products = products.filter(p => p.id !== id);
        renderProducts();
        updateStats();
        saveData();
        showNotification('删除成功！');
    }
}

// 打开配件弹窗
function openAccessoryModal() {
    document.getElementById('accessory-modal-title').textContent = '新增配件';
    document.getElementById('accessory-form').reset();
    document.getElementById('accessory-id').value = '';
    document.getElementById('accessory-modal').style.display = 'block';
}

// 编辑配件
function editAccessory(id) {
    const accessory = accessories.find(a => a.id === id);
    if (!accessory) return;
    
    document.getElementById('accessory-modal-title').textContent = '编辑配件';
    document.getElementById('accessory-id').value = accessory.id;
    document.getElementById('accessory-model').value = accessory.model;
    document.getElementById('accessory-name').value = accessory.name;
    document.getElementById('accessory-stock').value = accessory.stock;
    
    document.getElementById('accessory-modal').style.display = 'block';
}

// 删除配件
function deleteAccessory(id) {
    if (confirm('确定要删除这个配件吗？')) {
        // 从所有产品中移除这个配件
        products.forEach(p => {
            if (p.accessories) {
                p.accessories = p.accessories.filter(accItem => {
                    const accId = typeof accItem === 'object' ? accItem.accessoryId : accItem;
                    return accId !== id;
                });
            }
        });
        
        accessories = accessories.filter(a => a.id !== id);
        renderAccessories();
        renderProducts();
        updateStats();
        saveData();
        showNotification('删除成功！');
    }
}

// 打开出入库弹窗
function openStockModal(operation, type) {
    const isProduct = type === 'product';
    document.getElementById('stock-operation').value = operation;
    document.getElementById('stock-type').value = type;
    document.getElementById('stock-item-label').textContent = isProduct ? '产品' : '配件';
    
    const title = (operation === 'in' ? '📥 入库' : '📤 出库') + ' - ' + (isProduct ? '产品' : '配件');
    document.getElementById('stock-modal-title').textContent = title;
    
    // 填充选项
    const select = document.getElementById('stock-item-select');
    select.innerHTML = '';
    
    const items = isProduct ? products : accessories;
    items.forEach(item => {
        const option = document.createElement('option');
        option.value = item.id;
        option.textContent = `${item.model} - ${item.name} (当前库存：${item.stock})`;
        select.appendChild(option);
    });
    
    // 重置表单数据（数量和备注）
    document.getElementById('stock-quantity').value = '1';
    document.getElementById('stock-remark').value = '';
    
    // 如果是产品入库，显示配件自动出库提示
    const autoOutDiv = document.getElementById('auto-accessory-out');
    if (isProduct && operation === 'in') {
        autoOutDiv.style.display = 'block';
    } else {
        autoOutDiv.style.display = 'none';
    }
    
    document.getElementById('stock-modal').style.display = 'block';
}

// 关闭弹窗
function closeModal(modalId) {
    document.getElementById(modalId).style.display = 'none';
}

// 点击窗口外部关闭弹窗
window.onclick = function(event) {
    if (event.target.classList.contains('modal')) {
        event.target.style.display = 'none';
    }
}

// 表单提交 - 产品
document.getElementById('product-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const id = document.getElementById('product-id').value;
    
    // 收集选中的配件及其数量
    const selectedAccessories = [];
    accessories.forEach(acc => {
        const checkbox = document.getElementById(`acc-check-${acc.id}`);
        if (checkbox && checkbox.checked) {
            const qtyInput = document.getElementById(`acc-qty-${acc.id}`);
            const quantity = parseInt(qtyInput.value) || 1;
            selectedAccessories.push({
                accessoryId: acc.id,
                quantity: quantity
            });
        }
    });
    
    if (id) {
        // 编辑
        const product = products.find(p => p.id === parseInt(id));
        if (product) {
            product.model = document.getElementById('product-model').value;
            product.name = document.getElementById('product-name').value;
            product.accessories = selectedAccessories;
            showNotification('产品更新成功！');
        }
    } else {
        // 新增
        const newProduct = {
            id: Date.now(),
            model: document.getElementById('product-model').value,
            name: document.getElementById('product-name').value,
            stock: parseInt(document.getElementById('product-stock').value) || 0,
            accessories: selectedAccessories
        };
        products.push(newProduct);
        showNotification('产品添加成功！');
    }
    
    closeModal('product-modal');
    renderProducts();
    updateStats();
    saveData();
});

// 表单提交 - 配件
document.getElementById('accessory-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const id = document.getElementById('accessory-id').value;
    
    if (id) {
        // 编辑
        const accessory = accessories.find(a => a.id === parseInt(id));
        if (accessory) {
            accessory.model = document.getElementById('accessory-model').value;
            accessory.name = document.getElementById('accessory-name').value;
            showNotification('配件更新成功！');
        }
    } else {
        // 新增
        const newAccessory = {
            id: Date.now(),
            model: document.getElementById('accessory-model').value,
            name: document.getElementById('accessory-name').value,
            stock: parseInt(document.getElementById('accessory-stock').value) || 0
        };
        accessories.push(newAccessory);
        showNotification('配件添加成功！');
    }
    
    closeModal('accessory-modal');
    renderAccessories();
    updateStats();
    saveData();
});

// 表单提交 - 出入库
document.getElementById('stock-form').addEventListener('submit', function(e) {
    e.preventDefault();
    
    const type = document.getElementById('stock-type').value;
    const operation = document.getElementById('stock-operation').value;
    const itemId = parseInt(document.getElementById('stock-item-select').value);
    const quantity = parseInt(document.getElementById('stock-quantity').value);
    const remark = document.getElementById('stock-remark').value || '';
    
    if (type === 'product') {
        const product = products.find(p => p.id === itemId);
        if (product) {
            const oldStock = product.stock;
            
            if (operation === 'in') {
                product.stock += quantity;
                
                // 产品入库时，自动减少关联配件库存（按照配置的数量）
                if (product.accessories && product.accessories.length > 0) {
                    let totalAccessoryOut = 0;
                    product.accessories.forEach(accItem => {
                        const accId = typeof accItem === 'object' ? accItem.accessoryId : accItem;
                        const accQuantity = typeof accItem === 'object' ? accItem.quantity : 1;
                        
                        const accessory = accessories.find(a => a.id === accId);
                        if (accessory) {
                            const totalNeeded = accQuantity * quantity; // 配件总需求数量
                            if (accessory.stock >= totalNeeded) {
                                const oldAccessoryStock = accessory.stock;
                                accessory.stock -= totalNeeded;
                                totalAccessoryOut += totalNeeded;
                                
                                // 记录配件出库
                                addStockRecord('accessory', 'out', accessory.model, accessory.name, totalNeeded, accessory.stock, `产品 ${product.model} 入库 ${quantity} 个，按配置自动扣减 (${accQuantity}×${quantity})`);
                            } else {
                                showNotification(`警告：配件 "${accessory.name}" 库存不足！需要 ${totalNeeded} 个，当前只有 ${accessory.stock} 个。`, 'warning');
                            }
                        }
                    });
                    showNotification(`产品入库成功！已自动减少 ${totalAccessoryOut} 个关联配件库存。`);
                } else {
                    showNotification('产品入库成功！');
                }
            } else {
                if (product.stock >= quantity) {
                    product.stock -= quantity;
                    showNotification('产品出库成功！');
                } else {
                    alert('库存不足！');
                    return;
                }
            }
            
            // 记录产品出入库
            addStockRecord('product', operation, product.model, product.name, quantity, product.stock, remark);
        }
    } else {
        const accessory = accessories.find(a => a.id === itemId);
        if (accessory) {
            if (operation === 'in') {
                accessory.stock += quantity;
                showNotification('配件入库成功！');
            } else {
                if (accessory.stock >= quantity) {
                    accessory.stock -= quantity;
                    showNotification('配件出库成功！');
                } else {
                    alert('库存不足！');
                    return;
                }
            }
            
            // 记录配件出入库
            addStockRecord('accessory', operation, accessory.model, accessory.name, quantity, accessory.stock, remark);
        }
    }
    
    closeModal('stock-modal');
    renderProducts();
    renderAccessories();
    updateStats();
    saveData();
});

// 添加入库出库记录
function addStockRecord(type, operation, model, name, quantity, stockAfter, remark) {
    const record = {
        id: Date.now(),
        timestamp: new Date().toLocaleString('zh-CN'),
        type: type, // 'product' or 'accessory'
        operation: operation, // 'in' or 'out'
        model: model,
        name: name,
        quantity: quantity,
        stockAfter: stockAfter,
        remark: remark
    };
    
    stockRecords.unshift(record); // 添加到最前面
}

// 渲染记录列表
function renderRecords(filterText = '', filterType = 'all') {
    const tbody = document.getElementById('records-table-body');
    tbody.innerHTML = '';
    
    let filtered = stockRecords;
    
    // 文本筛选
    if (filterText) {
        filtered = filtered.filter(r => 
            r.model.toLowerCase().includes(filterText.toLowerCase()) ||
            r.name.toLowerCase().includes(filterText.toLowerCase()) ||
            r.remark.toLowerCase().includes(filterText.toLowerCase())
        );
    }
    
    // 类型筛选
    if (filterType !== 'all') {
        const [itemType, operation] = filterType.split('-');
        filtered = filtered.filter(r => r.type === itemType && r.operation === operation);
    }
    
    filtered.forEach(record => {
        const tr = document.createElement('tr');
        
        const typeBadge = record.type === 'product' ? '📱 产品' : '🔧 配件';
        const opClass = record.operation === 'in' ? 'stock-in' : 'stock-out';
        const opText = record.operation === 'in' ? '📥 入库' : '📤 出库';
        
        tr.innerHTML = `
            <td>${record.timestamp}</td>
            <td><span style="font-size: 12px;">${typeBadge}</span></td>
            <td><strong>${record.model}</strong></td>
            <td>${record.name}</td>
            <td class="${opClass}">${record.operation === 'in' ? '+' : '-'}${record.quantity}</td>
            <td>${record.stockAfter}</td>
            <td>${record.remark || '-'}</td>
        `;
        tbody.appendChild(tr);
    });
    
    // 更新统计
    updateRecordStats();
}

// 更新记录统计
function updateRecordStats() {
    const total = stockRecords.length;
    const inCount = stockRecords.filter(r => r.operation === 'in').length;
    const outCount = stockRecords.filter(r => r.operation === 'out').length;
    
    document.getElementById('total-records').textContent = total;
    document.getElementById('stock-in-count').textContent = inCount;
    document.getElementById('stock-out-count').textContent = outCount;
}

// 筛选记录
function filterRecords() {
    const text = document.getElementById('record-search').value;
    const type = document.getElementById('record-type-filter').value;
    renderRecords(text, type);
}

// 清空记录
function clearRecords() {
    if (confirm('确定要清空所有出入库记录吗？此操作不可恢复！')) {
        stockRecords = [];
        renderRecords();
        updateRecordStats();
        saveData();
        showNotification('记录已清空！');
    }
}

// 导出记录
function exportRecords() {
    let csvContent = '\uFEFF'; // BOM for UTF-8
    
    csvContent += '时间，类型，型号，名称，数量，操作后库存，备注\n';
    stockRecords.forEach(r => {
        const itemType = r.type === 'product' ? '产品' : '配件';
        const operation = r.operation === 'in' ? '入库' : '出库';
        csvContent += `${r.timestamp},${itemType}${operation},${r.model},${r.name},${r.operation === 'in' ? '+' : '-'}${r.quantity},${r.stockAfter},${r.remark}\n`;
    });
    
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'stock_records.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('记录已导出到 stock_records.csv 文件！');
}

// 获取当前日期字符串（格式：YYYYMMDD）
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

// 保存数据到文件（通过本地服务器）
async function saveData() {
    const data = {
        products: products,
        accessories: accessories,
        stockRecords: stockRecords,
        lastUpdated: new Date().toLocaleString('zh-CN')
    };
    
    try {
        const response = await fetch('/api/save', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(data)
        });
        
        const result = await response.json();
        
        if (response.ok && result.success) {
            // 同时保存到 localStorage 作为备份
            localStorage.setItem(`warehouse_${getCurrentDateStr()}`, JSON.stringify(data));
            showNotification(result.message);
        } else {
            throw new Error(result.error || '保存失败');
        }
    } catch (error) {
        console.error('保存失败:', error);
        // 降级方案：保存到 localStorage
        const dateStr = getCurrentDateStr();
        localStorage.setItem(`warehouse_${dateStr}`, JSON.stringify(data));
        showNotification(`服务器不可用，数据已保存到浏览器缓存 (${dateStr}.json)`);
    }
}

// 从服务器加载最新数据
async function loadLatestData() {
    try {
        const response = await fetch('/api/data');
        
        if (!response.ok) {
            throw new Error('服务器响应失败');
        }
        
        const data = await response.json();
        
        console.log('[加载数据] 从服务器成功加载数据');
        console.log(`[加载数据] 产品数：${data.products ? data.products.length : 0}`);
        console.log(`[加载数据] 配件数：${data.accessories ? data.accessories.length : 0}`);
        
        products = data.products || [];
        accessories = data.accessories || [];
        stockRecords = data.stockRecords || [];
        
        renderProducts();
        renderAccessories();
        renderRecords();
        updateStats();
        
        // 保存到 localStorage 作为缓存
        const dateStr = getCurrentDateStr();
        localStorage.setItem(`warehouse_${dateStr}`, JSON.stringify(data));
        
        showNotification('数据已加载');
        return true;
    } catch (error) {
        console.error('[加载数据] 从服务器加载失败:', error);
        
        // 降级方案：从 localStorage 加载
        let cachedData = null;
        let dateToLoad = getCurrentDateStr();
        
        console.log(`[加载数据] 开始从 localStorage 查找，从 ${dateToLoad} 开始...`);
        
        // 尝试从 localStorage 加载最多 30 天的数据
        for (let i = 0; i < 30 && !cachedData; i++) {
            cachedData = localStorage.getItem(`warehouse_${dateToLoad}`);
            if (cachedData) {
                console.log(`[加载数据] 找到缓存：${dateToLoad}`);
            } else {
                console.log(`[加载数据] 未找到 ${dateToLoad}，继续查找前一天...`);
                dateToLoad = getPreviousDateStr(dateToLoad);
            }
        }
        
        if (cachedData) {
            try {
                const data = JSON.parse(cachedData);
                products = data.products || [];
                accessories = data.accessories || [];
                stockRecords = data.stockRecords || [];
                
                console.log(`[加载数据] 成功解析缓存数据 (${dateToLoad})`);
                console.log(`[加载数据] 产品数：${products.length}`);
                console.log(`[加载数据] 配件数：${accessories.length}`);
                
                renderProducts();
                renderAccessories();
                renderRecords();
                updateStats();
                
                const msg = dateToLoad === getCurrentDateStr() ? 
                    '已加载今天的数据（缓存）' : 
                    `服务器不可用，已加载最近缓存 (${dateToLoad})`;
                showNotification(msg);
                return true;
            } catch (e) {
                console.error('[加载数据] 解析缓存数据失败:', e);
            }
        } else {
            console.log('[加载数据] 未在 localStorage 中找到任何数据');
        }
        
        return false;
    }
}

// 手动加载文件（保持不变，用于导入历史文件）
function loadData() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';
    
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(event) {
            try {
                const data = JSON.parse(event.target.result);
                products = data.products || [];
                accessories = data.accessories || [];
                stockRecords = data.stockRecords || [];
                
                renderProducts();
                renderAccessories();
                renderRecords();
                updateStats();
                
                // 保存到缓存和服务器
                const fileDate = extractDateFromFilename(file.name);
                const saveDataStr = JSON.stringify(data);
                
                if (fileDate) {
                    localStorage.setItem(`warehouse_${fileDate}`, saveDataStr);
                }
                
                // 尝试保存到服务器
                fetch('/api/save', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: saveDataStr
                }).catch(err => console.log('保存到服务器失败:', err));
                
                showNotification(`数据加载成功！${fileDate ? `已更新 ${fileDate}.json` : ''}`);
            } catch (error) {
                alert('文件格式错误，请上传正确的 JSON 数据文件！');
            }
        };
        reader.readAsText(file);
    };
    
    input.click();
}

// 从文件名提取日期
function extractDateFromFilename(filename) {
    const match = filename.match(/^(\d{8})\.json$/);
    return match ? match[1] : null;
}

// 导出到 Excel（CSV 格式）
function exportToExcel() {
    let csvContent = '\uFEFF'; // BOM for UTF-8
    
    // 产品数据
    csvContent += '=== 产品库存 ===\n';
    csvContent += '型号，名称，库存数量\n';
    products.forEach(p => {
        csvContent += `${p.model},${p.name},${p.stock}\n`;
    });
    
    csvContent += '\n=== 配件库存 ===\n';
    csvContent += '型号，名称，库存数量\n';
    accessories.forEach(a => {
        csvContent += `${a.model},${a.name},${a.stock}\n`;
    });
    
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'warehouse_export.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification('数据已导出到 warehouse_export.csv 文件！');
}

// 加载示例数据
function loadSampleData() {
    // 配件
    accessories = [
        { id: 1, model: 'PJ001', name: '充电器', stock: 100 },
        { id: 2, model: 'PJ002', name: '数据线', stock: 150 },
        { id: 3, model: 'PJ003', name: '保护壳', stock: 80 },
        { id: 4, model: 'PJ004', name: '屏幕保护膜', stock: 200 },
        { id: 5, model: 'PJ005', name: '耳机', stock: 50 }
    ];
    
    // 产品（使用新的配件数量配置格式）
    products = [
        { id: 1, model: 'CP001', name: '智能手机 X1', stock: 45, accessories: [
            { accessoryId: 1, quantity: 1 },
            { accessoryId: 2, quantity: 1 },
            { accessoryId: 3, quantity: 1 },
            { accessoryId: 4, quantity: 2 }
        ]},
        { id: 2, model: 'CP002', name: '智能手机 X2', stock: 32, accessories: [
            { accessoryId: 1, quantity: 1 },
            { accessoryId: 2, quantity: 1 },
            { accessoryId: 3, quantity: 1 }
        ]},
        { id: 3, model: 'CP003', name: '平板电脑 Pro', stock: 18, accessories: [
            { accessoryId: 1, quantity: 1 },
            { accessoryId: 2, quantity: 1 },
            { accessoryId: 5, quantity: 1 }
        ]},
        { id: 4, model: 'CP004', name: '智能手表 S1', stock: 25, accessories: [
            { accessoryId: 1, quantity: 1 }
        ]},
        { id: 5, model: 'CP005', name: '无线耳机 Air', stock: 60, accessories: [
            { accessoryId: 2, quantity: 1 }
        ]}
    ];
    
    // 初始化一些示例记录
    stockRecords = [
        {
            id: 1,
            timestamp: new Date().toLocaleString('zh-CN'),
            type: 'product',
            operation: 'in',
            model: 'CP001',
            name: '智能手机 X1',
            quantity: 10,
            stockAfter: 45,
            remark: '初始入库'
        },
        {
            id: 2,
            timestamp: new Date().toLocaleString('zh-CN'),
            type: 'accessory',
            operation: 'in',
            model: 'PJ001',
            name: '充电器',
            quantity: 50,
            stockAfter: 100,
            remark: '配件采购'
        }
    ];
}

// 显示通知
function showNotification(message, type = 'success') {
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    
    // 根据类型设置不同颜色
    if (type === 'warning') {
        notification.style.background = '#ffc107';
        notification.style.color = '#856404';
    } else if (type === 'error') {
        notification.style.background = '#dc3545';
        notification.style.color = 'white';
    } else {
        notification.style.background = '#28a745';
        notification.style.color = 'white';
    }
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// 打开历史版本弹窗
function openHistoryModal() {
    const tbody = document.getElementById('history-table-body');
    tbody.innerHTML = '';
    
    // 从 localStorage 获取所有版本
    const versions = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('warehouse_')) {
            const dateStr = key.replace('warehouse_', '');
            try {
                const data = JSON.parse(localStorage.getItem(key));
                versions.push({
                    date: dateStr,
                    updated: data.lastUpdated || '未知',
                    products: data.products ? data.products.length : 0,
                    accessories: data.accessories ? data.accessories.length : 0,
                    records: data.stockRecords ? data.stockRecords.length : 0
                });
            } catch (e) {
                console.error('解析版本数据失败:', e);
            }
        }
    }
    
    // 按日期倒序排序
    versions.sort((a, b) => b.date.localeCompare(a.date));
    
    if (versions.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; padding: 30px;">暂无历史版本</td></tr>';
    } else {
        versions.forEach(ver => {
            const tr = document.createElement('tr');
            const isToday = ver.date === getCurrentDateStr();
            
            tr.innerHTML = `
                <td>
                    <strong>${ver.date}</strong>
                    ${isToday ? '<span style="color: #28a745; font-size: 12px;">(今天)</span>' : ''}
                </td>
                <td>${ver.updated}</td>
                <td>${ver.products}</td>
                <td>${ver.accessories}</td>
                <td>${ver.records}</td>
                <td>
                    <button class="btn btn-primary" style="padding: 5px 10px;" onclick="loadVersion('${ver.date}')">加载</button>
                    <button class="btn btn-info" style="padding: 5px 10px;" onclick="downloadVersion('${ver.date}')">下载</button>
                </td>
            `;
            tbody.appendChild(tr);
        });
    }
    
    document.getElementById('history-modal').style.display = 'block';
}

// 加载指定版本
function loadVersion(dateStr) {
    const cachedData = localStorage.getItem(`warehouse_${dateStr}`);
    if (!cachedData) {
        alert('未找到该版本的数据！');
        return;
    }
    
    if (confirm(`确定要加载 ${dateStr} 的数据吗？当前未保存的修改将会丢失。`)) {
        try {
            const data = JSON.parse(cachedData);
            products = data.products || [];
            accessories = data.accessories || [];
            stockRecords = data.stockRecords || [];
            
            renderProducts();
            renderAccessories();
            renderRecords();
            updateStats();
            
            closeModal('history-modal');
            showNotification(`已加载 ${dateStr} 的数据`);
        } catch (error) {
            alert('加载失败，数据格式错误！');
        }
    }
}

// 下载指定版本
function downloadVersion(dateStr) {
    const cachedData = localStorage.getItem(`warehouse_${dateStr}`);
    if (!cachedData) {
        alert('未找到该版本的数据！');
        return;
    }
    
    const blob = new Blob([cachedData], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${dateStr}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    showNotification(`${dateStr}.json 已开始下载`);
}

// 批量下载所有版本
function downloadAllVersions() {
    const versions = [];
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('warehouse_')) {
            const dateStr = key.replace('warehouse_', '');
            versions.push(dateStr);
        }
    }
    
    if (versions.length === 0) {
        alert('暂无历史版本！');
        return;
    }
    
    // 创建 ZIP 包（使用 JSZip 库的话会更好，这里简化为逐个下载）
    let downloaded = 0;
    versions.forEach(dateStr => {
        setTimeout(() => {
            downloadVersion(dateStr);
            downloaded++;
        }, downloaded * 300); // 避免浏览器阻止批量下载
    });
    
    showNotification(`正在下载 ${versions.length} 个版本文件...`);
}

// 清理 30 天前的版本
function clearOldVersions() {
    const today = getCurrentDateStr();
    const thirtyDaysAgo = getPreviousDateStr(today);
    // 计算 30 天前的日期
    let dateToDelete = thirtyDaysAgo;
    for (let i = 0; i < 29; i++) {
        dateToDelete = getPreviousDateStr(dateToDelete);
    }
    
    let deletedCount = 0;
    const keysToDelete = [];
    
    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key.startsWith('warehouse_')) {
            const dateStr = key.replace('warehouse_', '');
            if (dateStr < dateToDelete) {
                keysToDelete.push(key);
            }
        }
    }
    
    if (keysToDelete.length === 0) {
        alert('没有需要清理的旧版本！');
        return;
    }
    
    if (confirm(`确定要删除 ${keysToDelete.length} 个 30 天前的版本吗？此操作不可恢复！`)) {
        keysToDelete.forEach(key => {
            localStorage.removeItem(key);
            deletedCount++;
        });
        
        openHistoryModal(); // 刷新列表
        showNotification(`已清理 ${deletedCount} 个旧版本`);
    }
}
