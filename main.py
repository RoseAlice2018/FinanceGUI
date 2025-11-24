from flask import Flask, render_template, request, jsonify
import json
import os
from datetime import datetime

app = Flask(__name__,
            static_folder='static',
            template_folder='templates')

# Data file path
DATA_FILE = 'data/wealth_data.json'


def load_data():
    """Load wealth data from JSON file"""
    if os.path.exists(DATA_FILE):
        with open(DATA_FILE, 'r', encoding='utf-8') as f:
            return json.load(f)
    # Default data structure
    return {
        "last_updated": datetime.now().isoformat(),
        "assets": {
            "stocks": {
                "name": "Stocks",
                "total": 0,
                "a_shares": {
                    "name": "A Shares",
                    "items": [],
                    "total": 0
                },
                "hk_stocks": {
                    "name": "HK Stocks",
                    "items": [],
                    "total": 0
                },
                "us_stocks": {
                    "name": "US Stocks",
                    "items": [],
                    "total": 0
                }
            },
            "funds": {
                "name": "Funds",
                "total": 0,
                "equity_funds": {
                    "name": "Equity Funds",
                    "items": [],
                    "total": 0
                },
                "bond_funds": {
                    "name": "Bond Funds",
                    "items": [],
                    "total": 0
                },
                "money_market_funds": {
                    "name": "Money Market Funds",
                    "items": [],
                    "total": 0
                }
            },
            "bank_deposits": {
                "name": "Bank Deposits",
                "items": [],
                "total": 0
            },
            "other": {
                "name": "Other Assets",
                "items": [],
                "total": 0
            }
        },
        "total_net_worth": 0
    }


def save_data(data):
    """Save wealth data to JSON file"""
    data["last_updated"] = datetime.now().isoformat()
    # Calculate totals
    total_net_worth = 0
    for category_key, category in data["assets"].items():
        if isinstance(category, dict) and "items" in category:
            # Simple category (like bank_deposits)
            category_total = sum(item.get("value", 0) for item in category["items"])
            category["total"] = category_total
            total_net_worth += category_total
        elif isinstance(category, dict):
            # Complex category with subcategories (like stocks)
            category_total = 0
            for subcategory_key, subcategory in category.items():
                if isinstance(subcategory, dict) and "items" in subcategory:
                    subcategory_total = sum(item.get("value", 0) for item in subcategory["items"])
                    subcategory["total"] = subcategory_total
                    category_total += subcategory_total
            category["total"] = category_total
            total_net_worth += category_total

    data["total_net_worth"] = total_net_worth

    os.makedirs(os.path.dirname(DATA_FILE), exist_ok=True)
    with open(DATA_FILE, 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False)


@app.route('/')
def index():
    return render_template('index.html')


@app.route('/api/assets')
def get_assets():
    data = load_data()
    return jsonify(data)


@app.route('/api/assets', methods=['POST'])
def add_asset():
    data = load_data()
    new_asset = request.json

    # Extract asset details
    category = new_asset.get('category')
    subcategory = new_asset.get('subcategory')
    asset_data = new_asset.get('asset')

    # Add asset to appropriate location
    if subcategory and category in data["assets"]:
        if subcategory in data["assets"][category]:
            data["assets"][category][subcategory]["items"].append(asset_data)
        else:
            # Create new subcategory if it doesn't exist
            data["assets"][category][subcategory] = {
                "name": subcategory.replace('_', ' ').title(),
                "items": [asset_data],
                "total": 0
            }
    elif category in data["assets"]:
        if "items" in data["assets"][category]:
            data["assets"][category]["items"].append(asset_data)
        else:
            # Handle case where we're adding to a complex category without specifying subcategory
            # Add to the first available subcategory or create a default one
            first_subcat_key = None
            for key in data["assets"][category]:
                if isinstance(data["assets"][category][key], dict) and "items" in data["assets"][category][key]:
                    first_subcat_key = key
                    break

            if first_subcat_key:
                data["assets"][category][first_subcat_key]["items"].append(asset_data)
            else:
                # Create a default subcategory
                default_subcat = "other_" + category
                data["assets"][category][default_subcat] = {
                    "name": "Other " + category.replace('_', ' ').title(),
                    "items": [asset_data],
                    "total": 0
                }

    save_data(data)
    return jsonify({"status": "success", "message": "Asset added successfully"})

@app.route('/api/assets/<category>/<subcategory>/<int:index>', methods=['PUT'])
def update_asset(category, subcategory, index):
    data = load_data()

    try:
        # 获取更新的数据
        update_data = request.json
        asset_data = update_data.get('asset')

        # 正确处理子类别和简单类别的更新
        if category in data["assets"]:
            if subcategory != 'items' and subcategory in data["assets"][category]:
                # 处理复杂类别（有子类别）
                if 0 <= index < len(data["assets"][category][subcategory]["items"]):
                    data["assets"][category][subcategory]["items"][index] = asset_data
                    save_data(data)
                    return jsonify({"status": "success", "message": "资产更新成功"})
                else:
                    return jsonify({"status": "error", "message": "资产索引超出范围"}), 400
            elif subcategory == 'items' and "items" in data["assets"][category]:
                # 处理简单类别（无子类别）
                if 0 <= index < len(data["assets"][category]["items"]):
                    data["assets"][category]["items"][index] = asset_data
                    save_data(data)
                    return jsonify({"status": "success", "message": "资产更新成功"})
                else:
                    return jsonify({"status": "error", "message": "资产索引超出范围"}), 400

        return jsonify({"status": "error", "message": "类别未找到"}), 404
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500

@app.route('/api/assets/<category>/<subcategory>/<int:index>', methods=['DELETE'])
def delete_asset(category, subcategory, index):
    data = load_data()

    try:
        # 正确处理子类别和简单类别的删除
        if category in data["assets"]:
            if subcategory != 'items' and subcategory in data["assets"][category]:
                # 处理复杂类别（有子类别）
                if 0 <= index < len(data["assets"][category][subcategory]["items"]):
                    data["assets"][category][subcategory]["items"].pop(index)
                    save_data(data)
                    return jsonify({"status": "success", "message": "资产删除成功"})
                else:
                    return jsonify({"status": "error", "message": "资产索引超出范围"}), 400
            elif subcategory == 'items' and "items" in data["assets"][category]:
                # 处理简单类别（无子类别）
                if 0 <= index < len(data["assets"][category]["items"]):
                    data["assets"][category]["items"].pop(index)
                    save_data(data)
                    return jsonify({"status": "success", "message": "资产删除成功"})
                else:
                    return jsonify({"status": "error", "message": "资产索引超出范围"}), 400

        return jsonify({"status": "error", "message": "类别未找到"}), 404
    except IndexError:
        return jsonify({"status": "error", "message": "资产未找到"}), 404
    except Exception as e:
        return jsonify({"status": "error", "message": str(e)}), 500


if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=33333)
