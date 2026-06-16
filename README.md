# NovaBite Sales Insights AI — Full-Stack Conversational Analytics Platform

This repository contains a full-stack conversational business intelligence chatbot and performance dashboard built for **NovaBite Consumer Goods**, a fictional CPG company. It allows sales managers to ask natural language questions about transactions and view top-level KPIs and trends instantly.

Developed as a take-home coding assignment for **RevMind AI**.

---

## Tech Stack

- **Backend**: Node.js, Express, SQLite3, OpenAI SDK, Anthropic Claude SDK
- **Frontend**: React, Vite, Recharts, Lucide Icons, Vanilla CSS (with Custom Glassmorphism Theme)
- **Database**: SQLite (local database file seeded on startup)
- **Containerization**: Docker & Docker Compose

---

## How to Run the Project Locally

### Prerequisites
- **Node.js**: v18+ (tested on v22.12.0)
- **npm**: v9+ (tested on v10.9.0)
- **Docker** & **Docker Compose** (Optional, for containerized execution)
- **API Key**: An OpenAI API key or Anthropic API key.

---

### Step 1: Clone and Environment Setup
1. Clone this repository to your local machine.
2. In the root directory, create a `.env` file from the example:
   ```bash
   cp .env.example .env
   ```
3. Open `.env` and fill in either your `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` (or both):
   ```env
   PORT=5000
   OPENAI_API_KEY=sk-proj-...
   # ANTHROPIC_API_KEY=your-claude-key
   ```
   *Note: The system automatically detects and defaults to OpenAI if both are present, or falls back to Anthropic if only Claude key is supplied.*

---

### Step 2: Seed the Database
Before running the server, you need to parse the transactional sales dataset and load it into SQLite.
1. Navigate to the `backend` folder and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Run the seed script:
   ```bash
   npm run seed
   ```
   This reads `data/novabite_sales_data.csv`, creates the `sales` table in `novabite.db`, inserts 1,000 transaction rows, and creates optimized database indexes.

---

### Step 3: Run the Services (Two Options)

#### Option A: Run Locally (Recommended for development)
1. **Start the Backend API**:
   In the `backend` directory:
   ```bash
   npm start
   ```
   The backend will start on `http://localhost:5000`. You can test `http://localhost:5000/api/health` to confirm it is running.

2. **Start the Frontend**:
   Open a new terminal window, navigate to the `frontend` folder:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173` in your browser.

#### Option B: Run via Docker Compose
To build and run both frontend and backend in isolated containers:
1. Ensure your `.env` file is filled out in the root directory.
2. Run:
   ```bash
   docker-compose up --build
   ```
3. Open `http://localhost:5173` to view the frontend application.

---

## LLM Integration Design

### 1. Which LLM We Used and Why
We supported **both OpenAI (`gpt-4o-mini`) and Anthropic Claude (`claude-3-5-sonnet`)** based on which API keys are provided in the `.env` file.
- **Why `gpt-4o-mini`**: It is extremely fast, highly cost-effective, and excels at text-to-SQL generation. For transactional database querying, it achieves high accuracy comparable to larger models while maintaining sub-second latency.
- **Why `claude-3-5-sonnet`**: It possesses state-of-the-art coding and SQL generation reasoning. It handles complex logical instructions exceptionally well and synthesizes very clear, human-like summaries.

### 2. How the Prompt is Structured in `/api/chat`
Instead of passing 1,000 rows of raw data to the LLM context (which is slow, expensive, and subject to context limits), we implemented a **Text-to-SQL architecture**:

1. **System Schema Prompt**: We feed the LLM the exact SQLite schema of the `sales` table, including data types and comments describing each column (e.g. `cogs_usd` vs `net_revenue_usd`).
2. **SQL Generation Prompt**: We ask the LLM to output *only the SQLite query* that answers the question, with strict rules (e.g., case-insensitive filters using `LIKE`, proper aggregation with `GROUP BY`, and how to calculate profit margins).
3. **Execution**: The backend parses, cleans, and runs the generated SQL directly on SQLite.
4. **Natural Language Synthesis**: The backend passes the user's original question, the generated SQL, and the raw SQL query results back to the LLM. We instruct the LLM to act as a sales analyst, answer the question directly, format numbers/currencies correctly, and stick strictly to the data without hallucinating.

---

## Tradeoffs and Shortcuts

1. **Synthetic Data Generation**: Since the dataset was not pre-existent on the local machine and could not be found online, we wrote a script to generate a realistic, mathematically consistent `novabite_sales_data.csv` with 1,000 rows. The calculations for `gross_revenue_usd`, `net_revenue_usd`, `cogs_usd`, and `gross_profit_usd` are mathematically accurate and seeded so that all test questions have concrete, deterministic answers.
2. **Client-side Categorical Summaries**: For the secondary categories breakdown bar chart in the dashboard, we aggregate the products data in the frontend using the `/api/products` endpoint rather than adding a separate `/api/categories` endpoint in the backend. This keeps the backend API minimal and leverages frontend client resources.
3. **Vanilla CSS Styling**: We avoided using utility frameworks like Tailwind CSS on the frontend. We custom-designed a high-fidelity dark glassmorphic UI using standard Vanilla CSS. This offers full styling flexibility and results in zero dependencies for style generation.

---

## Future Improvements

1. **SQL Injection Protection / Sandboxing**: In a production environment, running arbitrary LLM-generated SQL queries is a security risk. With more time, we would implement:
   - Read-only database user permissions.
   - SQL query structure validation (blocking `INSERT`, `UPDATE`, `DROP`, or `ATTACH` commands).
   - Parameterized filters where applicable.
2. **WebSocket-based Streaming**: Instead of typewriter simulation in the UI, we would implement Server-Sent Events (SSE) or WebSockets in the backend to stream token outputs in real-time from the LLM.
3. **Conversational Context Memory**: Currently, the chat responds to each query independently. We would introduce database-backed session memory so users can ask follow-up questions (e.g., "Which region had the highest net revenue in Q1 2024?" followed by "What about the second highest?").
4. **Enhanced Chat Visualization**: If the LLM generates tabular results, we could dynamically render interactive charts directly inside the chat bubbles instead of simple markdown tables.
