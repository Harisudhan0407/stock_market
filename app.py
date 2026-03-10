"""
Stock Analytics Application - Backend
Provides RESTful APIs for stock data using yfinance and serves frontend templates.
"""

from flask import Flask, render_template, request, jsonify
from flask_cors import CORS
import yfinance as yf
import pandas as pd
import requests

app = Flask(__name__)
CORS(app)

# ==========================================
# Frontend Routes
# ==========================================

@app.route('/')
def index():
    """Renders the home page."""
    return render_template('index.html')

@app.route('/company')
def company():
    """Renders the company information page."""
    return render_template('company.html')

@app.route('/stock')
def stock():
    """Renders the live stock data page."""
    return render_template('stock.html')

@app.route('/historical')
def historical():
    """Renders the historical data page."""
    return render_template('historical.html')

@app.route('/analysis')
def analysis():
    """Renders the analytics dashboard page."""
    return render_template('analysis.html')

# ==========================================
# API Endpoints
# ==========================================

@app.route('/api/company', methods=['GET'])
def api_company():
    """
    GET /api/company/
    Expects 'symbol' as a query parameter.
    Returns JSON with company name, sector, industry, business summary, and key officers.
    """
    symbol = request.args.get('symbol')
    if not symbol:
        return jsonify({"error": "Symbol is required"}), 400
    
    try:
        ticker = yf.Ticker(symbol.upper())
        info = ticker.info
        
        if "symbol" not in info and info.get('trailingPegRatio') is None and 'shortName' not in info:
             return jsonify({"error": "Invalid symbol or no data found"}), 404

        # Safely extract required fields
        data = {
            "company_name": info.get("shortName", info.get("longName", "N/A")),
            "sector": info.get("sector", "N/A"),
            "industry": info.get("industry", "N/A"),
            "business_summary": info.get("longBusinessSummary", "N/A"),
            "key_officers": info.get("companyOfficers", [])
        }
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": f"Failed to fetch data for symbol: {str(e)}"}), 500

@app.route('/api/stock', methods=['GET'])
def api_stock():
    """
    GET /api/stock/
    Expects 'symbol' as a query parameter.
    Returns current price, market state, price change, percentage change, day high, day low.
    """
    symbol = request.args.get('symbol')
    if not symbol:
        return jsonify({"error": "Symbol is required"}), 400
        
    try:
        ticker = yf.Ticker(symbol.upper())
        # We fetch the last 1 day to easily compute daily change from open or previous close
        # Using period '1d' gets today's high/low and current close
        history = ticker.history(period="1d")
        if history.empty:
             return jsonify({"error": "Invalid symbol or no data found"}), 404
             
        current_price = float(history['Close'].iloc[-1])
        open_price = float(history['Open'].iloc[-1])
        price_change = current_price - open_price
        percentage_change = (price_change / open_price) * 100 if open_price != 0 else 0
        
        data = {
            "current_price": round(current_price, 2),
            "market_state": "REGULAR", # Simplified fallback
            "price_change": round(price_change, 2),
            "percentage_change": round(percentage_change, 2),
            "day_high": round(float(history['High'].iloc[-1]), 2),
            "day_low": round(float(history['Low'].iloc[-1]), 2)
        }
        return jsonify(data)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/historical', methods=['POST'])
def api_historical():
    """
    POST /api/historical
    Expects JSON payload: { "symbol": "AAPL", "start_date": "YYYY-MM-DD", "end_date": "YYYY-MM-DD" }
    Returns daily historical data: date, open, close, high, low, volume.
    """
    data = request.json or {}
    symbol = data.get('symbol')
    start_date = data.get('start_date')
    end_date = data.get('end_date')
    
    if not symbol or not start_date or not end_date:
        return jsonify({"error": "Symbol, start_date, and end_date are required"}), 400
        
    try:
        ticker = yf.Ticker(symbol.upper())
        history = ticker.history(start=start_date, end=end_date)
        
        if history.empty:
             return jsonify({"error": "No data found for this time range or invalid symbol"}), 404
             
        history.reset_index(inplace=True)
        # Ensure Date column is a formatted string
        if 'Date' in history.columns:
            history['Date'] = history['Date'].dt.strftime('%Y-%m-%d')
        elif 'Datetime' in history.columns:
             history['Date'] = history['Datetime'].dt.strftime('%Y-%m-%d')
        
        # Filter necessary columns
        if not all(col in history.columns for col in ['Date', 'Open', 'Close', 'High', 'Low', 'Volume']):
             return jsonify({"error": "Historical data is missing required columns."}), 500

        records = history[['Date', 'Open', 'Close', 'High', 'Low', 'Volume']].to_dict('records')
        return jsonify(records)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

@app.route('/api/analysis', methods=['POST'])
def api_analysis():
    """
    POST /api/analysis
    Expects JSON payload: { "symbol": "AAPL", "start_date": "YYYY-MM-DD", "end_date": "YYYY-MM-DD" }
    Returns average, highest, lowest closing price, volatility, and trend.
    """
    data = request.json or {}
    symbol = data.get('symbol')
    start_date = data.get('start_date')
    end_date = data.get('end_date')
    
    if not symbol or not start_date or not end_date:
        return jsonify({"error": "Symbol, start_date, and end_date are required"}), 400
        
    try:
        ticker = yf.Ticker(symbol.upper())
        history = ticker.history(start=start_date, end=end_date)
        
        if history.empty:
             return jsonify({"error": "No data found for this time range or invalid symbol"}), 404
             
        closes = history['Close']
        average_closing_price = closes.mean()
        highest_closing_price = closes.max()
        lowest_closing_price = closes.min()
        price_volatility = closes.std()
        
        # Calculate overall trend
        start_price = float(closes.iloc[0])
        end_price = float(closes.iloc[-1])
        overall_trend = "uptrend" if end_price >= start_price else "downtrend"
        
        result = {
            "average_closing_price": round(float(average_closing_price), 2),
            "highest_closing_price": round(float(highest_closing_price), 2),
            "lowest_closing_price": round(float(lowest_closing_price), 2),
            "price_volatility": round(float(price_volatility), 2),
            "overall_trend": overall_trend
        }
        return jsonify(result)
    except Exception as e:
        return jsonify({"error": str(e)}), 500

if __name__ == '__main__':
    app.run(debug=True, host='0.0.0.0', port=5000)
