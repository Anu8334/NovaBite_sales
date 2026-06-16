import fs from 'fs';
import path from 'path';
import sqlite3 from 'sqlite3';
import csv from 'csv-parser';

const dbPath = path.join(process.cwd(), 'novabite.db');
const csvPath = path.join(process.cwd(), '..', 'data', 'novabite_sales_data.csv');

// Initialize database connection
const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
    process.exit(1);
  }
  console.log('Connected to SQLite database at:', dbPath);
});

// Run seeding process
db.serialize(() => {
  // Drop table if exists to start fresh
  db.run(`DROP TABLE IF EXISTS sales`, (err) => {
    if (err) console.error('Error dropping table:', err.message);
  });

  // Create sales table
  db.run(`
    CREATE TABLE sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transaction_id TEXT UNIQUE,
      date TEXT,
      month TEXT,
      quarter TEXT,
      sku TEXT,
      product_name TEXT,
      category TEXT,
      subcategory TEXT,
      region TEXT,
      channel TEXT,
      sales_rep TEXT,
      units_sold INTEGER,
      unit_price_usd REAL,
      gross_revenue_usd REAL,
      discount_pct REAL,
      net_revenue_usd REAL,
      cogs_usd REAL,
      gross_profit_usd REAL
    )
  `, (err) => {
    if (err) {
      console.error('Error creating table:', err.message);
      process.exit(1);
    }
    console.log('Table "sales" created successfully.');
    parseAndSeedCSV();
  });
});

function parseAndSeedCSV() {
  const stmt = db.prepare(`
    INSERT INTO sales (
      transaction_id, date, month, quarter, sku, product_name,
      category, subcategory, region, channel, sales_rep,
      units_sold, unit_price_usd, gross_revenue_usd, discount_pct,
      net_revenue_usd, cogs_usd, gross_profit_usd
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  let count = 0;

  fs.createReadStream(csvPath)
    .pipe(csv())
    .on('data', (row) => {
      stmt.run(
        row.transaction_id,
        row.date,
        row.month,
        row.quarter,
        row.sku,
        row.product_name,
        row.category,
        row.subcategory,
        row.region,
        row.channel,
        row.sales_rep,
        parseInt(row.units_sold, 10),
        parseFloat(row.unit_price_usd),
        parseFloat(row.gross_revenue_usd),
        parseFloat(row.discount_pct),
        parseFloat(row.net_revenue_usd),
        parseFloat(row.cogs_usd),
        parseFloat(row.gross_profit_usd)
      );
      count++;
    })
    .on('end', () => {
      stmt.finalize();
      console.log(`Successfully parsed and inserted ${count} rows from CSV.`);

      // Create indexes for optimization
      console.log('Creating database indexes for query performance...');
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_month ON sales(month)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_category ON sales(category)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_region ON sales(region)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_sales_rep ON sales(sales_rep)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_channel ON sales(channel)`);
      db.run(`CREATE INDEX IF NOT EXISTS idx_sales_product_name ON sales(product_name)`);

      db.close((err) => {
        if (err) {
          console.error('Error closing database:', err.message);
        } else {
          console.log('Database seeding completed. Connection closed.');
        }
      });
    })
    .on('error', (err) => {
      console.error('Error parsing CSV:', err.message);
    });
}
