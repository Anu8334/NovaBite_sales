import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { query, queryOne } from './db.js';
import { askChat } from './services/llm.service.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date() });
});

/**
 * GET /api/products
 * Returns distinct products with total net revenue and units sold
 */
app.get('/api/products', async (req, res) => {
  try {
    const sql = `
      SELECT 
        sku,
        product_name,
        category,
        subcategory,
        SUM(units_sold) as total_units_sold,
        ROUND(SUM(net_revenue_usd), 2) as total_net_revenue_usd
      FROM sales
      GROUP BY sku, product_name, category, subcategory
      ORDER BY total_net_revenue_usd DESC
    `;
    const products = await query(sql);
    res.json(products);
  } catch (err) {
    console.error('Error fetching products:', err.message);
    res.status(500).json({ error: 'Internal server error while fetching products.' });
  }
});

/**
 * GET /api/summary
 * Returns top-level KPIs: total net revenue, total units, gross profit margin %, top region, top channel, top product
 */
app.get('/api/summary', async (req, res) => {
  try {
    // Run SQL queries in parallel for efficiency
    const [totals, topRegion, topChannel, topProduct] = await Promise.all([
      queryOne(`
        SELECT 
          ROUND(SUM(net_revenue_usd), 2) as total_net_revenue,
          SUM(units_sold) as total_units_sold,
          ROUND((SUM(gross_profit_usd) / SUM(net_revenue_usd)) * 100, 2) as gross_profit_margin
        FROM sales
      `),
      queryOne(`
        SELECT region, ROUND(SUM(net_revenue_usd), 2) as revenue 
        FROM sales GROUP BY region ORDER BY revenue DESC LIMIT 1
      `),
      queryOne(`
        SELECT channel, ROUND(SUM(net_revenue_usd), 2) as revenue 
        FROM sales GROUP BY channel ORDER BY revenue DESC LIMIT 1
      `),
      queryOne(`
        SELECT product_name, ROUND(SUM(net_revenue_usd), 2) as revenue 
        FROM sales GROUP BY product_name ORDER BY revenue DESC LIMIT 1
      `)
    ]);

    res.json({
      total_net_revenue: totals.total_net_revenue,
      total_units_sold: totals.total_units_sold,
      gross_profit_margin_pct: totals.gross_profit_margin,
      top_region: topRegion ? topRegion.region : null,
      top_region_revenue: topRegion ? topRegion.revenue : null,
      top_channel: topChannel ? topChannel.channel : null,
      top_channel_revenue: topChannel ? topChannel.revenue : null,
      top_product: topProduct ? topProduct.product_name : null,
      top_product_revenue: topProduct ? topProduct.revenue : null
    });
  } catch (err) {
    console.error('Error fetching summary KPIs:', err.message);
    res.status(500).json({ error: 'Internal server error while fetching summary KPIs.' });
  }
});

/**
 * GET /api/trends
 * Returns monthly net revenue aggregated by month (for chart rendering)
 */
app.get('/api/trends', async (req, res) => {
  try {
    const sql = `
      SELECT 
        month,
        ROUND(SUM(net_revenue_usd), 2) as net_revenue,
        SUM(units_sold) as units_sold
      FROM sales
      GROUP BY month
      ORDER BY month ASC
    `;
    const trends = await query(sql);
    res.json(trends);
  } catch (err) {
    console.error('Error fetching trends:', err.message);
    res.status(500).json({ error: 'Internal server error while fetching trends.' });
  }
});

/**
 * POST /api/chat
 * Accepts { "question": "..." }, returns { "answer": "..." } (with generated SQL/results as metadata)
 */
app.post('/api/chat', async (req, res) => {
  const { question } = req.body;

  if (!question || typeof question !== 'string' || question.trim() === '') {
    return res.status(400).json({ error: 'Please provide a valid question string.' });
  }

  try {
    const chatResult = await askChat(question);
    res.json({
      answer: chatResult.answer,
      sql: chatResult.sql,        // Extra metadata for dashboard SQL inspection
      results: chatResult.results // Raw query results for display in the table if desired
    });
  } catch (err) {
    console.error('Error processing chat request:', err.message);
    res.status(500).json({ 
      error: 'Failed to process chat question.',
      details: err.message 
    });
  }
});

// Start Server
app.listen(PORT, () => {
  console.log(`NovaBite server is running on port ${PORT}`);
});
