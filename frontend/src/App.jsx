import React, { useState, useEffect, useRef } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Cell, Legend
} from 'recharts';
import { 
  LayoutDashboard, MessageSquare, DollarSign, Percent, MapPin, 
  ShoppingBag, TrendingUp, Search, Send, Database, ChevronDown, 
  ChevronUp, Sparkles, Activity, AlertCircle, RefreshCw
} from 'lucide-react';

const API_BASE_URL = 'http://localhost:5000/api';

// Simple Typewriter component for typing out LLM answers smoothly
const TypewriterText = ({ text, speed = 6, onComplete }) => {
  const [displayedText, setDisplayedText] = useState('');
  
  useEffect(() => {
    if (!text) return;
    let index = 0;
    setDisplayedText('');
    
    // Type word by word or chunk by chunk to keep it fast but smooth
    const words = text.split(' ');
    const interval = setInterval(() => {
      setDisplayedText((prev) => {
        const nextWords = words.slice(0, index + 1).join(' ');
        return nextWords;
      });
      index++;
      if (index >= words.length) {
        clearInterval(interval);
        if (onComplete) onComplete();
      }
    }, speed * 15);
    
    return () => clearInterval(interval);
  }, [text, speed]);

  return <div className="markdown-render">{displayedText}</div>;
};

function App() {
  const [activeView, setActiveView] = useState('dashboard');
  
  // Dashboard states
  const [kpis, setKpis] = useState(null);
  const [trends, setTrends] = useState([]);
  const [products, setProducts] = useState([]);
  const [categoryBreakdown, setCategoryBreakdown] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dashboardLoading, setDashboardLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState(null);

  // Chat states
  const [chatMessages, setChatMessages] = useState([]);
  const [userInput, setUserInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  const [expandedSqlIdx, setExpandedSqlIdx] = useState(null);

  const messagesEndRef = useRef(null);

  // Quick Questions
  const quickQuestions = [
    "Which region had the highest net revenue in Q1 2024?",
    "What is the gross profit margin for the Snacks category?",
    "Which sales rep closed the most units in 2025?",
    "Compare E-Commerce vs Modern Trade net revenue.",
    "What was the best performing product in the West region?"
  ];

  // Fetch Dashboard data
  const fetchDashboardData = async () => {
    setDashboardLoading(true);
    setDashboardError(null);
    try {
      const [summaryRes, trendsRes, productsRes] = await Promise.all([
        fetch(`${API_BASE_URL}/summary`),
        fetch(`${API_BASE_URL}/trends`),
        fetch(`${API_BASE_URL}/products`)
      ]);

      if (!summaryRes.ok || !trendsRes.ok || !productsRes.ok) {
        throw new Error('Failed to retrieve dashboard metrics.');
      }

      const summaryData = await summaryRes.json();
      const trendsData = await trendsRes.json();
      const productsData = await productsRes.json();

      setKpis(summaryData);
      setTrends(trendsData);
      setProducts(productsData);

      // Process product categories dynamically for secondary chart
      const catMap = {};
      productsData.forEach(p => {
        if (!catMap[p.category]) {
          catMap[p.category] = 0;
        }
        catMap[p.category] += p.total_net_revenue_usd;
      });
      const catArray = Object.keys(catMap).map(cat => ({
        name: cat,
        revenue: Math.round(catMap[cat])
      })).sort((a, b) => b.revenue - a.revenue);

      setCategoryBreakdown(catArray);
    } catch (err) {
      console.error('Error loading dashboard:', err);
      setDashboardError(err.message);
    } finally {
      setDashboardLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Scroll to bottom of chat
  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatMessages, chatLoading]);

  // Submit Question to Chat API
  const handleChatSubmit = async (e, forcedQuestion = null) => {
    if (e) e.preventDefault();
    const queryText = forcedQuestion || userInput;
    if (!queryText.trim() || chatLoading) return;

    // Add user message to state
    const newMessages = [...chatMessages, { role: 'user', text: queryText }];
    setChatMessages(newMessages);
    setUserInput('');
    setChatLoading(true);

    try {
      const response = await fetch(`${API_BASE_URL}/chat`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ question: queryText })
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.details || 'Unable to communicate with the insights service.');
      }

      const data = await response.json();
      
      // Add assistant response to state
      setChatMessages(prev => [
        ...prev,
        { 
          role: 'assistant', 
          text: data.answer, 
          sql: data.sql, 
          results: data.results,
          isNew: true // Flag to trigger typewriter effect
        }
      ]);
    } catch (err) {
      console.error('Chat error:', err);
      setChatMessages(prev => [
        ...prev,
        { role: 'assistant', text: `⚠️ Error: ${err.message}`, isError: true }
      ]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleQuickQuestion = (question) => {
    handleChatSubmit(null, question);
  };

  // Helper formatters
  const formatCurrency = (value) => {
    if (value === undefined || value === null) return '$0.00';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(value);
  };

  const formatPercent = (value) => {
    if (value === undefined || value === null) return '0%';
    return `${value.toFixed(1)}%`;
  };

  // Filtering products
  const filteredProducts = products.filter(p => {
    const q = searchQuery.toLowerCase();
    return p.product_name.toLowerCase().includes(q) ||
           p.sku.toLowerCase().includes(q) ||
           p.category.toLowerCase().includes(q) ||
           p.subcategory.toLowerCase().includes(q);
  });

  // Category Colors
  const COLORS = {
    'Personal Care': '#3b82f6', // blue
    'Snacks': '#f59e0b',        // amber
    'Beverages': '#8b5cf6',     // purple
    'Home Care': '#f43f5e'       // rose
  };

  return (
    <div className="app-container">
      {/* Sidebar Navigation */}
      <div className="sidebar">
        <div className="brand">
          <div className="brand-icon">NB</div>
          <div className="brand-name">NovaBite AI</div>
        </div>

        <div className="sidebar-menu">
          <div 
            className={`menu-item ${activeView === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveView('dashboard')}
          >
            <LayoutDashboard className="menu-item-icon" />
            <span>Dashboard</span>
          </div>
          <div 
            className={`menu-item ${activeView === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveView('chat')}
          >
            <MessageSquare className="menu-item-icon" />
            <span>AI Chatbot</span>
          </div>
        </div>

        <div className="sidebar-footer">
          <div className="user-avatar">AR</div>
          <div className="user-info">
            <span className="user-name">Anushka Roy</span>
            <span className="user-role">Sales Manager</span>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="main-content">
        <div className="top-header">
          <h1 className="header-title">
            {activeView === 'dashboard' ? 'Sales Performance Dashboard' : 'NovaBite Insights Assistant'}
          </h1>
          <div className="header-actions">
            <div className="api-badge">
              <div className="api-badge-dot"></div>
              <span>Database Connected</span>
            </div>
          </div>
        </div>

        {/* Dashboard View */}
        {activeView === 'dashboard' && (
          <div className="view-viewport">
            {dashboardLoading ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column', gap: '16px' }}>
                <RefreshCw className="typing-dot" style={{ width: '40px', height: '40px', animation: 'spin 1.5s linear infinite', color: '#06b6d4' }} />
                <p style={{ color: '#9ca3af', fontWeight: 500 }}>Gathering sales reports...</p>
              </div>
            ) : dashboardError ? (
              <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '60vh', flexDirection: 'column', gap: '16px', color: '#f43f5e', textAlign: 'center' }}>
                <AlertCircle style={{ width: '48px', height: '48px' }} />
                <p style={{ fontWeight: 600 }}>Error loading dashboard data</p>
                <p style={{ color: '#9ca3af', fontSize: '0.9rem' }}>{dashboardError}</p>
                <button onClick={fetchDashboardData} style={{ padding: '8px 16px', background: 'rgba(244, 63, 94, 0.1)', border: '1px solid rgba(244, 63, 94, 0.2)', borderRadius: '8px', color: '#f43f5e', cursor: 'pointer', marginTop: '12px' }}>Try Again</button>
              </div>
            ) : (
              <div className="dashboard-grid">
                {/* KPI Cards Row */}
                <div className="kpis-row">
                  <div className="kpi-card">
                    <div className="kpi-header">
                      <span className="kpi-title">Total Net Revenue</span>
                      <div className="kpi-icon-wrapper">
                        <DollarSign size={20} />
                      </div>
                    </div>
                    <div className="kpi-value">{formatCurrency(kpis?.total_net_revenue)}</div>
                    <div className="kpi-trend">
                      <span className="trend-up">↑ 14.2%</span>
                      <span>vs previous period</span>
                    </div>
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-header">
                      <span className="kpi-title">Gross Profit Margin</span>
                      <div className="kpi-icon-wrapper">
                        <Percent size={20} />
                      </div>
                    </div>
                    <div className="kpi-value">{formatPercent(kpis?.gross_profit_margin_pct)}</div>
                    <div className="kpi-trend">
                      <span className="trend-up">↑ 0.8%</span>
                      <span>healthy range</span>
                    </div>
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-header">
                      <span className="kpi-title">Top Performance Region</span>
                      <div className="kpi-icon-wrapper">
                        <MapPin size={20} />
                      </div>
                    </div>
                    <div className="kpi-value">{kpis?.top_region}</div>
                    <div className="kpi-trend">
                      <span>Gross Net: </span>
                      <span className="trend-up">{formatCurrency(kpis?.top_region_revenue)}</span>
                    </div>
                  </div>

                  <div className="kpi-card">
                    <div className="kpi-header">
                      <span className="kpi-title">Top Selling SKU</span>
                      <div className="kpi-icon-wrapper">
                        <ShoppingBag size={20} />
                      </div>
                    </div>
                    <div className="kpi-value" style={{ fontSize: '1.45rem', lineHeight: '2.2rem' }}>
                      {kpis?.top_product}
                    </div>
                    <div className="kpi-trend">
                      <span>Total Net: </span>
                      <span className="trend-up">{formatCurrency(kpis?.top_product_revenue)}</span>
                    </div>
                  </div>
                </div>

                {/* Charts Row */}
                <div className="charts-row">
                  {/* Primary Trend Chart */}
                  <div className="chart-card">
                    <div className="chart-header">
                      <div>
                        <h2 className="chart-title">Net Revenue Trend</h2>
                        <p className="chart-subtitle">Monthly transaction summary (Jan 2024 - Dec 2025)</p>
                      </div>
                      <TrendingUp size={20} style={{ color: '#06b6d4' }} />
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={trends} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                          <defs>
                            <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.8}/>
                              <stop offset="95%" stopColor="#06b6d4" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.04)" />
                          <XAxis 
                            dataKey="month" 
                            stroke="#6b7280" 
                            fontSize={11}
                            tickLine={false}
                          />
                          <YAxis 
                            stroke="#6b7280" 
                            fontSize={11}
                            tickLine={false}
                            axisLine={false}
                            tickFormatter={(v) => `$${v/1000}k`}
                          />
                          <Tooltip 
                            contentStyle={{ 
                              backgroundColor: '#0f172a', 
                              borderColor: 'rgba(255, 255, 255, 0.08)',
                              borderRadius: '8px',
                              color: '#fff',
                              fontFamily: 'Plus Jakarta Sans',
                              fontSize: 12
                            }}
                            formatter={(v) => [formatCurrency(v), 'Net Revenue']}
                          />
                          <Line 
                            type="monotone" 
                            dataKey="net_revenue" 
                            stroke="#06b6d4" 
                            strokeWidth={3} 
                            dot={{ fill: '#06b6d4', r: 4 }}
                            activeDot={{ r: 6, strokeWidth: 0 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Secondary Category breakdown chart */}
                  <div className="chart-card">
                    <div className="chart-header">
                      <div>
                        <h2 className="chart-title">Revenue by Category</h2>
                        <p className="chart-subtitle">Category contribution breakdown</p>
                      </div>
                    </div>
                    <div className="chart-container">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryBreakdown} layout="vertical" margin={{ top: 10, right: 10, left: 20, bottom: 0 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255, 255, 255, 0.04)" horizontal={false} />
                          <XAxis type="number" stroke="#6b7280" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `$${v/1000}k`} />
                          <YAxis dataKey="name" type="category" stroke="#6b7280" fontSize={10} tickLine={false} width={80} />
                          <Tooltip
                            contentStyle={{
                              backgroundColor: '#0f172a',
                              borderColor: 'rgba(255, 255, 255, 0.08)',
                              borderRadius: '8px',
                              color: '#fff',
                              fontFamily: 'Plus Jakarta Sans',
                              fontSize: 12
                            }}
                            formatter={(v) => [formatCurrency(v), 'Revenue']}
                          />
                          <Bar dataKey="revenue" radius={[0, 4, 4, 0]}>
                            {categoryBreakdown.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={COLORS[entry.name] || '#6366f1'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Products Table */}
                <div className="table-card">
                  <div className="table-header">
                    <div className="table-title-group">
                      <h2 className="table-title">Product SKU Breakdown</h2>
                      <p className="table-subtitle">Sales records grouped by product line</p>
                    </div>
                    <div className="search-input-wrapper">
                      <Search className="search-icon" />
                      <input 
                        type="text" 
                        placeholder="Search product, category..." 
                        className="search-input"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="table-wrapper">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>SKU</th>
                          <th>Product Name</th>
                          <th>Category</th>
                          <th>Subcategory</th>
                          <th>Units Sold</th>
                          <th>Net Revenue</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map((p) => (
                          <tr key={p.sku}>
                            <td>
                              <span className="sku-badge">{p.sku}</span>
                            </td>
                            <td style={{ fontWeight: 600 }}>{p.product_name}</td>
                            <td>
                              <span className={`category-tag ${
                                p.category === 'Personal Care' ? 'tag-personal' :
                                p.category === 'Snacks' ? 'tag-snacks' :
                                p.category === 'Beverages' ? 'tag-beverages' : 'tag-home'
                              }`}>
                                {p.category}
                              </span>
                            </td>
                            <td style={{ color: '#9ca3af' }}>{p.subcategory}</td>
                            <td style={{ fontWeight: 500 }}>{p.total_units_sold.toLocaleString()}</td>
                            <td style={{ fontWeight: 700, color: '#f3f4f6' }}>{formatCurrency(p.total_net_revenue_usd)}</td>
                          </tr>
                        ))}
                        {filteredProducts.length === 0 && (
                          <tr>
                            <td colSpan={6} style={{ textAlign: 'center', color: '#6b7280', padding: '32px' }}>
                              No products found matching your search.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Chatbot View */}
        {activeView === 'chat' && (
          <div className="chat-container-view">
            {chatMessages.length === 0 ? (
              <div className="chat-welcome">
                <div className="welcome-icon">
                  <Sparkles size={32} />
                </div>
                <h2 className="welcome-title">NovaBite Insights Copilot</h2>
                <p className="welcome-desc">
                  Ask me natural language questions about NovaBite sales, revenue, profit margins, top sales reps, or regional trends.
                </p>
                <div className="welcome-desc" style={{ marginTop: '12px', fontSize: '0.8rem', color: '#6b7280' }}>
                  Click one of the sample questions below to get started instantly:
                </div>
              </div>
            ) : (
              <div className="chat-history">
                <div className="chat-history-inner">
                  {chatMessages.map((msg, idx) => (
                    <div key={idx} className={`chat-bubble ${msg.role}`}>
                      <div className={`chat-avatar ${msg.role}`}>
                        {msg.role === 'user' ? 'U' : 'AI'}
                      </div>
                      <div className="chat-body">
                        <div className="chat-sender-name">
                          {msg.role === 'user' ? 'You' : 'NovaBite Copilot'}
                        </div>
                        <div className="chat-content">
                          {msg.role === 'user' ? (
                            <div>{msg.text}</div>
                          ) : msg.isNew ? (
                            <TypewriterText 
                              text={msg.text} 
                              onComplete={() => {
                                // Clear typing effect flag when completed
                                setChatMessages(prev => {
                                  const copy = [...prev];
                                  if (copy[idx]) {
                                    copy[idx] = { ...copy[idx], isNew: false };
                                  }
                                  return copy;
                                });
                              }}
                            />
                          ) : (
                            <div style={{ whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                          )}
                        </div>

                        {/* Collapsible SQL Inspector for Assistant Messages */}
                        {msg.role === 'assistant' && msg.sql && (
                          <div className="sql-inspector">
                            <div 
                              className="sql-inspector-header"
                              onClick={() => setExpandedSqlIdx(expandedSqlIdx === idx ? null : idx)}
                            >
                              <div className="sql-inspector-title">
                                <Database size={14} />
                                <span>SQL Query executed</span>
                              </div>
                              {expandedSqlIdx === idx ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                            </div>
                            {expandedSqlIdx === idx && (
                              <div className="sql-inspector-body">
                                {msg.sql}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}

                  {chatLoading && (
                    <div className="chat-bubble assistant">
                      <div className="chat-avatar assistant">AI</div>
                      <div className="chat-body">
                        <div className="chat-sender-name">NovaBite Copilot</div>
                        <div className="typing-indicator">
                          <div className="typing-dot"></div>
                          <div className="typing-dot"></div>
                          <div className="typing-dot"></div>
                        </div>
                      </div>
                    </div>
                  )}
                  
                  <div ref={messagesEndRef} />
                </div>
              </div>
            )}

            {/* Quick Questions suggestion row */}
            <div className="quick-questions">
              {quickQuestions.map((q, index) => (
                <button
                  key={index}
                  className="quick-question-btn"
                  onClick={() => handleQuickQuestion(q)}
                  disabled={chatLoading}
                >
                  {q}
                </button>
              ))}
            </div>

            {/* Input Form */}
            <div className="chat-input-wrapper">
              <form onSubmit={handleChatSubmit} className="chat-form">
                <input 
                  type="text" 
                  value={userInput}
                  onChange={(e) => setUserInput(e.target.value)}
                  placeholder="Ask a question (e.g. 'Compare gross profit margins of Personal Care vs Snacks')"
                  className="chat-input"
                  disabled={chatLoading}
                />
                <button 
                  type="submit" 
                  className="chat-send-btn"
                  disabled={chatLoading || !userInput.trim()}
                >
                  <Send size={18} />
                </button>
              </form>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
