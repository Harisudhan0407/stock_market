// Utility functions
const formatCurrency = (value) => {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD'
    }).format(value);
};

const formatPercent = (value) => {
    return new Intl.NumberFormat('en-US', {
        style: 'percent',
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }).format(value / 100);
};

const showLoader = () => {
    document.getElementById('loader').style.display = 'flex';
    document.getElementById('result-container').style.display = 'none';
    document.getElementById('error-message').style.display = 'none';
};

const hideLoader = () => {
    document.getElementById('loader').style.display = 'none';
};

const showError = (message) => {
    hideLoader();
    const errorEl = document.getElementById('error-message');
    errorEl.textContent = message;
    errorEl.style.display = 'block';
};

const showResult = () => {
    hideLoader();
    document.getElementById('result-container').style.display = 'block';
};

// ==========================================
// Page Specific Logic
// ==========================================

// Company Page
const fetchCompanyData = async (e) => {
    e.preventDefault();
    const symbol = document.getElementById('symbol-input').value.trim();
    if (!symbol) return;

    showLoader();

    try {
        const response = await fetch(`/api/company?symbol=${symbol}`);
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error || 'Failed to fetch company data');

        document.getElementById('company-name').textContent = data.company_name;
        document.getElementById('company-sector').textContent = data.sector;
        document.getElementById('company-industry').textContent = data.industry;
        document.getElementById('company-summary').textContent = data.business_summary;
        
        const officersList = document.getElementById('company-officers');
        officersList.innerHTML = '';
        if (data.key_officers && data.key_officers.length > 0) {
            data.key_officers.slice(0, 5).forEach(officer => {
                const li = document.createElement('li');
                li.style.marginBottom = '0.5rem';
                li.innerHTML = `<strong>${officer.name || 'N/A'}</strong> - ${officer.title || 'N/A'}`;
                officersList.appendChild(li);
            });
        } else {
            officersList.innerHTML = '<li>No officer data available</li>';
        }

        showResult();
    } catch (err) {
        showError(err.message);
    }
};

// Stock Data Page
const fetchStockData = async (e) => {
    e.preventDefault();
    const symbol = document.getElementById('symbol-input').value.trim();
    if (!symbol) return;

    showLoader();

    try {
        const response = await fetch(`/api/stock?symbol=${symbol}`);
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error || 'Failed to fetch stock data');

        document.getElementById('ticker-display').textContent = symbol.toUpperCase();
        document.getElementById('stock-price').textContent = formatCurrency(data.current_price);
        
        const changeEl = document.getElementById('stock-change');
        const sign = data.price_change >= 0 ? '+' : '';
        const colorClass = data.price_change >= 0 ? 'text-success' : 'text-danger';
        changeEl.textContent = `${sign}${formatCurrency(data.price_change)} (${sign}${data.percentage_change}%)`;
        changeEl.className = `info-card-value ${colorClass}`;

        document.getElementById('stock-high').textContent = formatCurrency(data.day_high);
        document.getElementById('stock-low').textContent = formatCurrency(data.day_low);
        document.getElementById('stock-market').textContent = data.market_state;

        showResult();
    } catch (err) {
        showError(err.message);
    }
};

// Historical Data Page
let historyChart = null;
const fetchHistoricalData = async (e) => {
    e.preventDefault();
    const symbol = document.getElementById('symbol-input').value.trim();
    const startDate = document.getElementById('start-date').value;
    const endDate = document.getElementById('end-date').value;
    
    if (!symbol || !startDate || !endDate) return;

    showLoader();

    try {
        const response = await fetch('/api/historical', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol, start_date: startDate, end_date: endDate })
        });
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error || 'Failed to fetch historical data');

        const dates = data.map(d => d.Date);
        const prices = data.map(d => d.Close);

        const ctx = document.getElementById('historyChart').getContext('2d');
        if (historyChart) {
            historyChart.destroy();
        }

        Chart.defaults.color = '#94a3b8';
        historyChart = new Chart(ctx, {
            type: 'line',
            data: {
                labels: dates,
                datasets: [{
                    label: `${symbol.toUpperCase()} Closing Price`,
                    data: prices,
                    borderColor: '#3b82f6',
                    backgroundColor: 'rgba(59, 130, 246, 0.1)',
                    borderWidth: 2,
                    fill: true,
                    tension: 0.4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        labels: { color: '#f8fafc' }
                    }
                },
                scales: {
                    x: { grid: { color: 'rgba(255, 255, 255, 0.05)' } },
                    y: { grid: { color: 'rgba(255, 255, 255, 0.05)' } }
                }
            }
        });

        // Populate Table
        const tbody = document.getElementById('history-table-body');
        tbody.innerHTML = '';
        // Show last 10 days in table to avoid massive DOM
        data.slice(-10).reverse().forEach(row => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="padding: 1rem; border-bottom: 1px solid var(--border-color);">${row.Date}</td>
                <td style="padding: 1rem; border-bottom: 1px solid var(--border-color);">${formatCurrency(row.Open)}</td>
                <td style="padding: 1rem; border-bottom: 1px solid var(--border-color);">${formatCurrency(row.Close)}</td>
                <td style="padding: 1rem; border-bottom: 1px solid var(--border-color);">${row.Volume.toLocaleString()}</td>
            `;
            tbody.appendChild(tr);
        });

        showResult();
    } catch (err) {
        showError(err.message);
    }
};

// Analysis Page
const fetchAnalysisData = async (e) => {
    e.preventDefault();
    const symbol = document.getElementById('symbol-input').value.trim();
    const startDate = document.getElementById('start-date').value;
    const endDate = document.getElementById('end-date').value;
    
    if (!symbol || !startDate || !endDate) return;

    showLoader();

    try {
        const response = await fetch('/api/analysis', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ symbol, start_date: startDate, end_date: endDate })
        });
        const data = await response.json();
        
        if (!response.ok) throw new Error(data.error || 'Failed to fetch analysis data');

        document.getElementById('analysis-ticker').textContent = symbol.toUpperCase();
        document.getElementById('analysis-avg').textContent = formatCurrency(data.average_closing_price);
        document.getElementById('analysis-high').textContent = formatCurrency(data.highest_closing_price);
        document.getElementById('analysis-low').textContent = formatCurrency(data.lowest_closing_price);
        document.getElementById('analysis-volatility').textContent = formatCurrency(data.price_volatility);
        
        const trendEl = document.getElementById('analysis-trend');
        trendEl.textContent = data.overall_trend.charAt(0).toUpperCase() + data.overall_trend.slice(1);
        trendEl.className = `info-card-value ${data.overall_trend === 'uptrend' ? 'text-success' : 'text-danger'}`;

        showResult();
    } catch (err) {
        showError(err.message);
    }
};

// Event Listeners setup
document.addEventListener('DOMContentLoaded', () => {
    const companyForm = document.getElementById('company-form');
    if (companyForm) companyForm.addEventListener('submit', fetchCompanyData);
    
    const stockForm = document.getElementById('stock-form');
    if (stockForm) stockForm.addEventListener('submit', fetchStockData);

    const historyForm = document.getElementById('history-form');
    if (historyForm) historyForm.addEventListener('submit', fetchHistoricalData);

    const analysisForm = document.getElementById('analysis-form');
    if (analysisForm) analysisForm.addEventListener('submit', fetchAnalysisData);
});
