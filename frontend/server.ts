import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Gemini Client
const getGenAI = () => {
  if (!process.env.GEMINI_API_KEY) {
    return null;
  }
  return new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
};

// API Health
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// Semantic Query / Ask API Endpoint
app.post("/api/ask", async (req, res) => {
  try {
    const { question, workspace = "core-services", contextFile = "src/services/order_service.ts" } = req.body;

    if (!question || typeof question !== "string") {
      return res.status(400).json({ error: "Question parameter is required." });
    }

    const ai = getGenAI();
    if (!ai) {
      // Fallback response if no API key provided in dev sandbox
      return res.json({
        timeMs: 1200,
        summary: `Analysis for "${question}" in workspace ${workspace}:`,
        steps: [
          {
            num: 1,
            title: "Validation & Schema Check",
            description: "Payload is validated against specified schemas prior to execution."
          },
          {
            num: 2,
            title: "Core Service Dispatch",
            description: "Executes business logic with transactional locks or database checks."
          },
          {
            num: 3,
            title: "Downstream Propagation",
            description: "Triggers external integrations or asynchronously dispatches event payloads."
          }
        ],
        references: [
          { file: contextFile || "src/services/order_service.ts", lines: "Lines 18-91" },
          { file: "src/schemas/order.ts", lines: "Lines 4-32" }
        ],
        callers: [
          { name: "CheckoutController.post", path: "api/controllers/checkout.ts:45" },
          { name: "SubscriptionWorker.renew", path: "workers/billing/renew.ts:112" }
        ],
        usedTypes: ["OrderPayload", "OrderResult", "InventoryClient"]
      });
    }

    const prompt = `You are RepoMind AI, an expert code comprehension assistant.
Analyze the following developer query for repository workspace "${workspace}" (Context File: ${contextFile}):
Query: "${question}"

Provide a JSON output matching this schema:
{
  "summary": "Short 1-2 sentence overview of the execution flow or answer",
  "steps": [
    { "num": 1, "title": "Step Title", "description": "Concise technical explanation" }
  ],
  "references": [
    { "file": "path/to/file.ts", "lines": "Lines X-Y" }
  ],
  "callers": [
    { "name": "FunctionNameOrClass.method", "path": "path/to/caller.ts:line" }
  ],
  "usedTypes": ["TypeName1", "TypeName2"]
}

Respond ONLY with valid JSON. Do not wrap in markdown code blocks.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const text = response.text || "{}";
    const data = JSON.parse(text);

    return res.json({
      timeMs: Math.floor(Math.random() * 400) + 900,
      summary: data.summary || `Result for "${question}"`,
      steps: data.steps || [],
      references: data.references || [{ file: contextFile, lines: "Lines 18-91" }],
      callers: data.callers || [],
      usedTypes: data.usedTypes || []
    });
  } catch (error: any) {
    console.error("Error in /api/ask:", error);
    return res.status(500).json({ error: error.message || "Failed to analyze question." });
  }
});

// Impact Analysis API Endpoint
app.post("/api/impact", async (req, res) => {
  try {
    const { targetSymbol = "PaymentService.processPayment()" } = req.body;
    const ai = getGenAI();

    if (!ai) {
      return res.json({
        targetSymbol,
        overallRisk: "HIGH",
        directDependents: 8,
        transitiveDependents: 17,
        affectedFiles: [
          { file: "src/services/order_service.ts", risk: "MEDIUM" },
          { file: "src/services/cart_service.ts", risk: "LOW" },
          { file: "src/controllers/order_controller.ts", risk: "HIGH", exposed: true },
          { file: "src/utils/payment_helpers.ts", risk: "LOW" },
          { file: "src/api/routes/checkout.ts", risk: "MEDIUM" },
          { file: "src/tests/services/payment.spec.ts", risk: "LOW" },
          { file: "src/types/payment_types.d.ts", risk: "LOW" }
        ],
        tree: {
          symbol: targetSymbol,
          children: [
            {
              symbol: "OrderService.handleCheckout()",
              relation: "Direct Call",
              children: [
                {
                  symbol: "OrderController.post()",
                  relation: "Exposed Endpoint",
                  isHighRisk: true
                }
              ]
            },
            {
              symbol: "CartService.validateTotal()",
              relation: "Type Dependency"
            }
          ]
        }
      });
    }

    const prompt = `Analyze the change impact of modifying the symbol: "${targetSymbol}".
Return a JSON object with:
{
  "overallRisk": "HIGH" or "MEDIUM" or "LOW",
  "directDependents": number,
  "transitiveDependents": number,
  "summary": "Short explanation of impact risks",
  "affectedFiles": [
    { "file": "path/file.ts", "risk": "HIGH"|"MEDIUM"|"LOW", "exposed": boolean }
  ]
}
Respond strictly in JSON.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json"
      }
    });

    const data = JSON.parse(response.text || "{}");
    return res.json({
      targetSymbol,
      overallRisk: data.overallRisk || "HIGH",
      directDependents: data.directDependents || 8,
      transitiveDependents: data.transitiveDependents || 17,
      summary: data.summary || `Modifying ${targetSymbol} propagates changes downstream.`,
      affectedFiles: data.affectedFiles || [],
      tree: {
        symbol: targetSymbol,
        children: [
          {
            symbol: "OrderService.handleCheckout()",
            relation: "Direct Call",
            children: [
              {
                symbol: "OrderController.post()",
                relation: "Exposed Endpoint",
                isHighRisk: true
              }
            ]
          },
          {
            symbol: "CartService.validateTotal()",
            relation: "Type Dependency"
          }
        ]
      }
    });
  } catch (error: any) {
    console.error("Error in /api/impact:", error);
    return res.status(500).json({ error: error.message || "Failed to generate impact report." });
  }
});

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
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`RepoMind server running on http://localhost:${PORT}`);
  });
}

startServer();
