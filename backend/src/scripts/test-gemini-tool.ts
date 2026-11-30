
import "dotenv/config";
import { GoogleGenAI, FunctionCallingConfigMode } from "@google/genai";
import { findServicesByUserId } from "../repositories/service.repository.js";
import { pool } from "../config/db.js";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({ apiKey });

async function main() {
  try {
    // 1. Déclarer un outil disponible pour Gemini
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents:
        "Quelles prestations proposes-tu et à quels prix ? Utilise l'outil list_services.",
      config: {
        tools: [
          {
            functionDeclarations: [
              {
                name: "list_services",
                description:
                  "Récupère les prestations actives et leurs prix catalogue.",
                parametersJsonSchema: {
                  type: "object",
                  properties: {},
                },
              },
            ],
          },
        ],
        toolConfig: {
          functionCallingConfig: {
            mode: FunctionCallingConfigMode.ANY,
            allowedFunctionNames: ["list_services"],
          },
        },
      },
    });

    // 2. Vérifier la fonction demandée par Gemini
    const functionCall = response.functionCalls?.[0];

    if (!functionCall || functionCall.name !== "list_services") {
      throw new Error("Gemini did not request list_services");
    }

    console.log("Gemini demande :", functionCall.name);

    // 3. Exécuter notre véritable fonction backend
    // ID 2 = Demo User, uniquement pour ce test local
    const services = await findServicesByUserId("2");

    console.log("Prestations récupérées dans PostgreSQL :");
    console.log(services);

const modelContent = response.candidates?.[0]?.content;

if (!modelContent) {
  throw new Error("Missing Gemini response content");
}

const finalResponse = await ai.models.generateContent({
  model: "gemini-3.5-flash-lite",
  contents: [
    {
      role: "user",
      parts: [{
        text: "Quelles prestations proposes-tu et à quels prix ?"
      }],
    },
    modelContent,
    {
      role: "user",
      parts: [{
        functionResponse: {
          name: "list_services",
          ...(functionCall.id ? { id: functionCall.id } : {}),
        response: {
  services,
  currency: "ILS",
  currency_symbol: "₪",
},
        },
      }],
    },
  ],
  config: {
systemInstruction:
  "Tu es l'assistant d'un CRM israélien. " +
  "Utilise uniquement les informations fournies par les outils. " +
  "Tous les prix sont exprimés en shekels israéliens (ILS, ₪). " +
  "N'invente jamais de prix, de devise ou de prestation.",
  },
});

console.log("\nRéponse finale de Gemini :");
console.log(finalResponse.text);

  } catch (error) {
    console.error("Erreur tool calling :", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await main();
