// DOM Elements
const assetsContainer = document.getElementById('assets-container');
const addAssetBtn = document.getElementById('add-asset-btn');
const modal = document.getElementById('add-asset-modal');
const closeModal = document.querySelector('.close');
const addAssetForm = document.getElementById('add-asset-form');
const categorySelect = document.getElementById('category');
const subcategoryGroup = document.getElementById('subcategory-group');
const subcategorySelect = document.getElementById('subcategory');
const totalNetWorthEl = document.getElementById('total-net-worth');
const lastUpdatedEl = document.getElementById('last-updated');

// 添加全局变量来跟踪当前编辑的资产
let currentEditAsset = {
    category: null,
    subcategory: null,
    index: null,
    isEditing: false
};


// Category configurations
const categoryConfig = {
    stocks: {
        name: "Stocks",
        icon: "fa-solid fa-chart-line",
        subcategories: {
            a_shares: "A Shares",
            hk_stocks: "HK Stocks",
            us_stocks: "US Stocks"
        }
    },
    funds: {
        name: "Funds",
        icon: "fa-solid fa-coins",
        subcategories: {
            equity_funds: "Equity Funds",
            bond_funds: "Bond Funds",
            money_market_funds: "Money Market Funds"
        }
    },
    bank_deposits: {
        name: "Bank Deposits",
        icon: "fa-solid fa-building-columns"
    },
    other: {
        name: "Other Assets",
        icon: "fa-solid fa-box-archive"
    }
};

// Event Listeners
document.addEventListener('DOMContentLoaded', function() {
    loadAssets();
});

addAssetBtn.addEventListener('click', () => {
    modal.style.display = 'block';
});

closeModal.addEventListener('click', () => {
    modal.style.display = 'none';
});

window.addEventListener('click', (event) => {
    if (event.target === modal) {
        modal.style.display = 'none';
    }
});

categorySelect.addEventListener('change', function() {
    const category = this.value;
    if (category && categoryConfig[category].subcategories) {
        subcategoryGroup.style.display = 'block';
        populateSubcategories(category);
    } else {
        subcategoryGroup.style.display = 'none';
    }
});

addAssetForm.addEventListener('submit', function(e) {
    e.preventDefault();
    addNewAsset();
});

// Functions
async function loadAssets() {
    try {
        const response = await fetch('/api/assets');
        const data = await response.json();

        // Update summary
        totalNetWorthEl.textContent = formatCurrency(data.total_net_worth);
        if (data.last_updated) {
            const date = new Date(data.last_updated);
            lastUpdatedEl.textContent = date.toLocaleString();
        }

        // Render assets
        renderAssets(data.assets);
    } catch (error) {
        console.error('Error loading assets:', error);
        assetsContainer.innerHTML = '<p>Error loading assets. Please try again.</p>';
    }
}

function renderAssets(assets) {
    assetsContainer.innerHTML = '';

    Object.keys(assets).forEach(categoryKey => {
        const category = assets[categoryKey];
        if (!category || typeof category !== 'object') return;

        const categorySection = document.createElement('div');
        categorySection.className = 'category-section';

        const config = categoryConfig[categoryKey] || {
            name: category.name || categoryKey,
            icon: 'fa-solid fa-folder'
        };

        categorySection.innerHTML = `
            <div class="category-header">
                <h2><i class="${config.icon}"></i> ${config.name}</h2>
                <div class="category-total">${formatCurrency(category.total)}</div>
            </div>
            <div class="category-content">
                ${renderCategoryContent(categoryKey, category)}
            </div>
        `;

        assetsContainer.appendChild(categorySection);
    });
}

function renderCategoryContent(categoryKey, category) {
    // Check if this is a simple category (like bank_deposits) or complex (like stocks with subcategories)
    if (category.items) {
        // Simple category
        return `
            <div class="subcategory-assets">
                ${category.items.map((asset, index) => renderAssetItem(categoryKey, null, asset, index)).join('')}
                ${category.items.length === 0 ? '<p class="no-assets">No assets in this category</p>' : ''}
            </div>
        `;
    } else {
        // Complex category with subcategories
        let content = '';
        Object.keys(category).forEach(subcategoryKey => {
            const subcategory = category[subcategoryKey];
            if (typeof subcategory === 'object' && subcategory.items) {
                content += `
                    <div class="subcategory-section">
                        <div class="subcategory-header">
                            <h3><i class="fas fa-layer-group"></i> ${subcategory.name}</h3>
                            <div class="category-total">${formatCurrency(subcategory.total)}</div>
                        </div>
                        <div class="subcategory-assets">
                            ${subcategory.items.map((asset, index) => renderAssetItem(categoryKey, subcategoryKey, asset, index)).join('')}
                            ${subcategory.items.length === 0 ? '<p class="no-assets">No assets in this subcategory</p>' : ''}
                        </div>
                    </div>
                `;
            }
        });
        return content;
    }
}

function renderAssetItem(categoryKey, subcategoryKey, asset, index) {
    // 修正传递给 editAsset 和 deleteAsset 的参数
    const subcategoryParam = subcategoryKey || 'null';

    return `
        <div class="asset-item">
            <div class="asset-info">
                <h4>${asset.name}</h4>
                <div class="asset-meta">${asset.description || ''}</div>
            </div>
            <div class="asset-details">
                <div class="asset-value">${formatCurrency(asset.value)}</div>
                <div class="asset-quantity">${asset.quantity} 单位</div>
            </div>
            <div class="asset-actions">
                <button onclick="editAsset('${categoryKey}', '${subcategoryParam}', ${index})"
                        title="编辑资产" class="edit-btn">
                    <i class="fas fa-edit"></i>
                </button>
                <button onclick="deleteAsset('${categoryKey}', '${subcategoryParam}', ${index})"
                        title="删除资产" class="delete-btn">
                    <i class="fas fa-trash"></i>
                </button>
            </div>
        </div>
    `;
}

function populateSubcategories(category) {
    const subcategories = categoryConfig[category].subcategories;
    subcategorySelect.innerHTML = '<option value="">Select Subcategory</option>';

    Object.keys(subcategories).forEach(key => {
        const option = document.createElement('option');
        option.value = key;
        option.textContent = subcategories[key];
        subcategorySelect.appendChild(option);
    });
}

async function addNewAsset() {
    const category = categorySelect.value;
    const subcategory = subcategorySelect.value;
    const name = document.getElementById('asset-name').value;
    const value = parseFloat(document.getElementById('asset-value').value);
    const quantity = parseFloat(document.getElementById('asset-quantity').value);
    const description = document.getElementById('asset-description').value;

    if (!category || !name || isNaN(value) || isNaN(quantity)) {
        alert('Please fill in all required fields');
        return;
    }

    const assetData = {
        category: category,
        subcategory: subcategory || undefined,
        asset: {
            name: name,
            value: value,
            quantity: quantity,
            description: description,
            added_date: new Date().toISOString()
        }
    };

    try {
        const response = await fetch('/api/assets', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(assetData)
        });

        const result = await response.json();

        if (result.status === 'success') {
            // Reset form and close modal
            addAssetForm.reset();
            modal.style.display = 'none';

            // Reload assets
            loadAssets();
        } else {
            alert('Error adding asset: ' + result.message);
        }
    } catch (error) {
        console.error('Error adding asset:', error);
        alert('Error adding asset. Please try again.');
    }
}

// 添加重置表单函数
function resetForm() {
    addAssetForm.reset();
    modal.style.display = 'none';
    currentEditAsset = { category: null, subcategory: null, index: null, isEditing: false };

    // 恢复模态框默认状态
    document.querySelector('#add-asset-modal h2').textContent = '添加新资产';
    document.querySelector('#add-asset-form button[type="submit"]').textContent = '添加资产';
}


// 修复 deleteAsset 函数
async function deleteAsset(category, subcategory, index) {
    if (!confirm('确定要删除这个资产吗？')) {
        return;
    }

    try {
        // 构造正确的URL
        const actualSubcategory = subcategory === 'null' ? 'items' : subcategory;
        const url = `/api/assets/${category}/${actualSubcategory}/${index}`;

        const response = await fetch(url, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.status === 'success') {
            loadAssets();
            alert('资产删除成功');
        } else {
            alert('删除资产出错: ' + result.message);
        }
    } catch (error) {
        console.error('删除资产错误:', error);
        alert('删除资产失败，请重试。');
    }
}

// 修改 editAsset 函数
function editAsset(category, subcategory, index) {
    // 设置当前编辑状态
    currentEditAsset = {
        category: category,
        subcategory: subcategory === 'null' ? null : subcategory,
        index: index,
        isEditing: true
    };

    // 获取资产数据
    fetch('/api/assets')
        .then(response => response.json())
        .then(data => {
            let asset;
            if (currentEditAsset.subcategory) {
                asset = data.assets[currentEditAsset.category][currentEditAsset.subcategory].items[currentEditAsset.index];
            } else {
                asset = data.assets[currentEditAsset.category].items[currentEditAsset.index];
            }

            // 填充表单数据
            document.getElementById('asset-name').value = asset.name;
            document.getElementById('asset-value').value = asset.value;
            document.getElementById('asset-quantity').value = asset.quantity;
            document.getElementById('asset-description').value = asset.description || '';

            // 设置类别选择
            document.getElementById('category').value = currentEditAsset.category;

            // 如果有子类别，显示并设置子类别
            if (currentEditAsset.subcategory) {
                document.getElementById('subcategory-group').style.display = 'block';
                populateSubcategories(currentEditAsset.category);
                setTimeout(() => {
                    document.getElementById('subcategory').value = currentEditAsset.subcategory;
                }, 100);
            } else {
                document.getElementById('subcategory-group').style.display = 'none';
            }

            // 更改模态框标题和按钮文字
            document.querySelector('#add-asset-modal h2').textContent = '编辑资产';
            document.querySelector('#add-asset-form button[type="submit"]').textContent = '更新资产';

            // 显示模态框
            modal.style.display = 'block';
        })
        .catch(error => {
            console.error('获取资产数据错误:', error);
            alert('获取资产数据失败');
        });
}


function formatCurrency(amount) {
    return new Intl.NumberFormat('zh-CN', {
        style: 'currency',
        currency: 'CNY',
        minimumFractionDigits: 2
    }).format(amount);
}
