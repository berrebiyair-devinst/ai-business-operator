
import "dotenv/config";
import { GoogleGenAI, FunctionCallingConfigMode } from "@google/genai";
import { prepareQuoteForUser } from "../services/quote-preparation.service.js";
import { pool } from "../config/db.js";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({ apiKey });

const model = "gemini-3.5-flash-lite";

const userPrompt =
  "Prépare un devis pour Noam Levi avec une prestation Website Development, quantité 1.";

async function main() {
  try {
    // 1. Gemini analyse la demande
    const response = await ai.models.generateContent({
      model,
      contents: userPrompt,
      config: {
        systemInstruction:
          "Tu es un assistant de gestion commerciale. " +
          "Utilise prepare_quote pour préparer les devis. " +
          "N'invente aucun client, service ou prix. " +
          "Ne prétends jamais avoir enregistré un devis.",

        tools: [{
          functionDeclarations: [{
            name: "prepare_quote",
            description:
              "Prépare un devis sans l'enregistrer en base de données.",
            parametersJsonSchema: {
              type: "object",
              properties: {
                clientName: { type: "string" },
                serviceName: { type: "string" },
                quantity: { type: "integer" },
              },
              required: [
                "clientName",
                "serviceName",
                "quantity",
              ],
            },
          }],
        }],

        toolConfig: {
          functionCallingConfig: {
            mode: FunctionCallingConfigMode.ANY,
            allowedFunctionNames: ["prepare_quote"],
          },
        },
      },
    });

    // 2. Récupérer les arguments proposés par Gemini
    const functionCall = response.functionCalls?.[0];

    if (!functionCall || functionCall.name !== "prepare_quote") {
      throw new Error("Gemini did not call prepare_quote");
    }

    const args = functionCall.args ?? {};

    console.log("Gemini demande :", functionCall.name);
    console.log("Arguments :", args);

    if (
      typeof args.clientName !== "string" ||
      typeof args.serviceName !== "string" ||
      typeof args.quantity !== "number"
    ) {
      throw new Error("Invalid tool arguments");
    }

    // 3. Notre backend prépare le devis
    // User 2 : uniquement pour ce test local
    const result = await prepareQuoteForUser(
      "2",
      args.clientName,
      args.serviceName,
      args.quantity
    );

    console.log("\nRésultat du backend :");
    console.log(JSON.stringify(result, null, 2));

    // 4. Envoyer le résultat à Gemini
    const modelContent = response.candidates?.[0]?.content;

    if (!modelContent) {
      throw new Error("Missing Gemini response");
    }

    const finalResponse = await ai.models.generateContent({
      model,
      contents: [
        {
          role: "user",
          parts: [{ text: userPrompt }],
        },
        modelContent,
        {
          role: "user",
          parts: [{
            functionResponse: {
              name: "prepare_quote",
              ...(functionCall.id ? { id: functionCall.id } : {}),
              response: result,
            },
          }],
        },
      ],
      config: {
        systemInstruction:
          "Réponds en français. " +
          "Les prix sont en shekels israéliens (₪). " +
          "Présente uniquement les données confirmées par l'outil. " +
          "Si une clarification est nécessaire, pose une question. " +
          "Indique clairement que le devis n'est pas enregistré.",
      },
    });

    console.log("\nRéponse finale de Gemini :");
    console.log(finalResponse.text);

  } catch (error) {
    console.error("Erreur :", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await main();
