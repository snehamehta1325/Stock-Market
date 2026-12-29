import express from "express";
import { analyzePrices } from "./analytics";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: '10mb' }));

// Lazy initializer for Google GenAI client
let aiClient: GoogleGenAI | null = null;
function getGenAI() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY") {
      aiClient = new GoogleGenAI({
        apiKey: apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
  }
  return aiClient;
}

// Ensure api endpoints are defined first!
app.get("/api/health", (req, res) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

app.post("/api/analytics", (req,res) => {
  try {
    return res.json(analyzePrices(req.body?.prices, req.body?.annualRiskFreeRate ?? 0));
  } catch {
    return res.status(400).json({error:"Supply at least three valid daily closing prices with unique dates and a valid risk-free rate."});
  }
});

// Dynamic executive insights using Gemini
app.post("/api/insights", async (req, res) => {
  const { stocks } = req.body;
  if (!stocks || !Array.isArray(stocks) || stocks.length === 0) {
    return res.status(400).json({ error: "Missing or invalid stocks data" });
  }

  if (stocks.length > 5000 || stocks.some(s => !s || typeof s.symbol !== "string" || typeof s.sector !== "string" || !Number.isFinite(s.yearlyPctChng) || !Number.isFinite(s.ltp) || s.ltp <= 0)) {
    return res.status(400).json({ error: "Invalid equity records" });
  }

  // Pre-calculate statistics for prompt and fallback
  const sortedByYear = [...stocks].sort((a, b) => b.yearlyPctChng - a.yearlyPctChng);
  const bestStock = sortedByYear[0];
  const worstStock = sortedByYear[sortedByYear.length - 1];

  // Sector calculations
  const sectorMap: Record<string, { totalReturn: number; count: number; leader: string; maxRet: number }> = Object.create(null);
  stocks.forEach(s => {
    if (!sectorMap[s.sector]) {
      sectorMap[s.sector] = { totalReturn: 0, count: 0, leader: s.symbol, maxRet: s.yearlyPctChng };
    }
    const sec = sectorMap[s.sector];
    sec.totalReturn += s.yearlyPctChng;
    sec.count += 1;
    if (s.yearlyPctChng > sec.maxRet) {
      sec.maxRet = s.yearlyPctChng;
      sec.leader = s.symbol;
    }
  });

  const sectorMetrics = Object.entries(sectorMap).map(([sector, data]) => ({
    sector,
    avgReturn: parseFloat((data.totalReturn / data.count).toFixed(2)),
    leaderSymbol: data.leader,
    leaderReturn: data.maxRet
  }));
  const bestSectorObj = [...sectorMetrics].sort((a, b) => b.avgReturn - a.avgReturn)[0] || { sector: "N/A", leaderSymbol: "N/A", avgReturn: 0, leaderReturn: 0 };

  const promptText = `Analyze the supplied equity snapshot for educational research. Use only supplied evidence. Do not invent causal explanations, historical risk metrics or investment recommendations.
  
  PORTFOLIO OVERVIEW STATS:
  - Total scanned equities: ${stocks.length}
  - Strongest 1-year performer: ${bestStock.symbol} with absolute return of ${bestStock.yearlyPctChng}% (Current close: ${bestStock.ltp})
  - Weakest 1-year performer: ${worstStock.symbol} with negative return of ${worstStock.yearlyPctChng}% (Current close: ${worstStock.ltp})
  - Strongest sector on average return: "${bestSectorObj.sector}" (Avg: ${bestSectorObj.avgReturn}%, Leader: ${bestSectorObj.leaderSymbol} returning ${bestSectorObj.leaderReturn}%)
  
  All equities list and metrics:
  ${JSON.stringify(stocks.map(s => ({ sym: s.symbol, sec: s.sector, ltp: s.ltp, return: s.yearlyPctChng, monthly: s.monthlyPctChng, volume: s.volume })))}
  
  Generate analytical observations about market trends, volatility clusters in sectors, liquidity distribution, trading volumes, and strategic asset allocation recommendations for an executive summary portfolio board presentation. Respond in JSON match-ready schema.`;

  try {
    const ai = getGenAI();
    if (!ai) {
      throw new Error("No Gemini API key available. Gracefully running local quantitative generation...");
    }

    const modelConfig = {
      systemInstruction: "You are an educational data analyst. Ground every observation in supplied data and identify missing evidence. Do not provide investment recommendations. Return properly structured JSON matching the requested responseSchema.",
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          bestPerformer: {
            type: Type.OBJECT,
            properties: {
              symbol: { type: Type.STRING, description: "Official stock symbol" },
              return: { type: Type.NUMBER, description: "Yearly return value in %" },
              reason: { type: Type.STRING, description: "CFA attribution explanation for outperformance" }
            },
            required: ["symbol", "return", "reason"]
          },
          worstPerformer: {
            type: Type.OBJECT,
            properties: {
              symbol: { type: Type.STRING, description: "Official stock symbol" },
              return: { type: Type.NUMBER, description: "Yearly return value in %" },
              reason: { type: Type.STRING, description: "CFA attribution explanation for underperformance" }
            },
            required: ["symbol", "return", "reason"]
          },
          sectorLeader: {
            type: Type.OBJECT,
            properties: {
              sector: { type: Type.STRING, description: "Best performing sector description" },
              symbol: { type: Type.STRING, description: "Top individual stock within that sector" },
              return: { type: Type.NUMBER, description: "Leader yearly return value in %" }
            },
            required: ["sector", "symbol", "return"]
          },
          keyObservations: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "4-5 institutional-grade business intelligence observations on liquidity, volume spikes, valuation metrics, and market conditions"
          },
          investmentStrategySummary: { type: Type.STRING, description: "Comprehensive, publication-ready executive investment recommendation summary" }
        },
        required: ["bestPerformer", "worstPerformer", "sectorLeader", "keyObservations", "investmentStrategySummary"]
      }
    };

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
        config: modelConfig,
      });
    } catch (modelErr: any) {
      console.log("Primary model busy. Activating secondary intelligence track...");
      // Wait a short delay before retrying with fallback model
      await new Promise((resolve) => setTimeout(resolve, 600));
      response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: promptText,
        config: modelConfig,
      });
    }

    if (response && response.text) {
      const insights = JSON.parse(response.text.trim());
      return res.json(insights);
    } else {
      throw new Error("No text response received from generation agent");
    }
  } catch (err: any) {
    console.log("Using standard quantitative model fallback.");
    
    const validRanges = stocks.filter(s => Number.isFinite(s.fiftyTwoWH) && Number.isFinite(s.fiftyTwoWL) && s.fiftyTwoWH > s.fiftyTwoWL);
    const topQuartile = validRanges.filter(s => (s.ltp - s.fiftyTwoWL) / (s.fiftyTwoWH - s.fiftyTwoWL) > 0.75).length;
    return res.json({
      bestPerformer: { symbol: bestStock.symbol, return: bestStock.yearlyPctChng, reason: "Highest reported annual return in the supplied snapshot." },
      worstPerformer: { symbol: worstStock.symbol, return: worstStock.yearlyPctChng, reason: "Lowest reported annual return in the supplied snapshot." },
      sectorLeader: { sector: bestSectorObj.sector, symbol: bestSectorObj.leaderSymbol, return: bestSectorObj.leaderReturn },
      keyObservations: [
        `Annual return spread: ${(bestStock.yearlyPctChng - worstStock.yearlyPctChng).toFixed(2)} percentage points.`,
        `Leading sector by equal-weight mean reported return: ${bestSectorObj.sector} (${bestSectorObj.avgReturn}%).`,
        validRanges.length ? `${topQuartile} of ${validRanges.length} equities with valid annual ranges are above the 75% range position.` : "Annual price ranges unavailable.",
        "Historical volatility, beta and Sharpe ratio require historical prices and cannot be inferred from this snapshot."
      ],
      investmentStrategySummary: "Descriptive snapshot analysis only. Historical risk and diversification require additional data. Not investment advice."
    });
  }
});

// AI Financial Advisor conversational assistant endpoint
app.post("/api/chat", async (req, res) => {
  const { messages, stocksContext } = req.body;
  if (!Array.isArray(messages) || messages.length === 0 || typeof messages[messages.length - 1]?.text !== "string" || messages[messages.length - 1].text.length > 4000 || (stocksContext != null && !Array.isArray(stocksContext))) {
    return res.status(400).json({ error: "Messages array is required." });
  }

  const promptText = `You are an educational financial data analysis assistant. Do not provide personalized investment advice or invent missing data.
  
  CONTEXT EQUTIES PORTFOLIO OVERVIEW:
  Available Equities context:
  ${JSON.stringify(stocksContext ? stocksContext.slice(0, 30).map((s: any) => ({ symbol: s.symbol, sector: s.sector, close: s.ltp, returns_365: s.yearlyPctChng, volume: s.volume })) : "No stock context loaded")}.
  
  Maintain an executive, authoritative, highly helpful, quantitative tone. Explain formulas when asked, but never report calculated risk metrics without the necessary historical inputs. Respond in elegant Markdown with bold headings.
  
  User query: "${messages[messages.length - 1]?.text}"`;

  try {
    const ai = getGenAI();
    if (!ai) {
      throw new Error("Gemini API key is missing or not configured.");
    }

    let response;
    try {
      response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: promptText,
      });
    } catch (chatModelErr: any) {
      console.log("Primary conversational logic busy. Activating secondary model stream...");
      await new Promise((resolve) => setTimeout(resolve, 500));
      response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: promptText,
      });
    }

    if (response && response.text) {
      return res.json({ text: response.text });
    } else {
      throw new Error("No conversational text available");
    }
  } catch (err: any) {
    console.log("Conversational path using local Quantitative rule engine.");
    
    return res.json({ text: "AI commentary is unavailable. Explore the dashboard's reported equity and sector metrics. Historical risk metrics and causal explanations require additional evidence. This tool does not provide investment advice." });
  }
});

// Configure Vite middleware in development, serve build directory in production
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Bloomberg Analytics Server active on http://0.0.0.0:${PORT}`);
  });
}

startServer();
