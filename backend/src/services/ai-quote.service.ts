
import { GoogleGenAI, FunctionCallingConfigMode } from "@google/genai";
import { prepareQuoteForUser } from "./quote-preparation.service.js";

const MODEL = "gemini-3.5-flash-lite";

export async function generateQuotePreview(
  userId: string,
  message: string
) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is missing");
  }

  const ai = new GoogleGenAI({ apiKey });

  // 1. Demander à Gemini d'analyser le message
  const response = await ai.models.generateContent({
    model: MODEL,
    contents: message,
    config: {
      systemInstruction:
        "Tu es un assistant commercial. " +
        "Utilise prepare_quote pour préparer les devis. " +
        "N'invente aucun client, service ou prix. " +
        "Tu ne peux pas enregistrer un devis.",

      tools: [{
        functionDeclarations: [{
          name: "prepare_quote",
          description: "Prépare un devis sans l'enregistrer.",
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

  // 2. Vérifier la demande d'outil
  const functionCall = response.functionCalls?.[0];

  if (!functionCall || functionCall.name !== "prepare_quote") {
    throw new Error("Expected prepare_quote function call");
  }

  const args = functionCall.args ?? {};

  if (
    typeof args.clientName !== "string" ||
    typeof args.serviceName !== "string" ||
    typeof args.quantity !== "number"
  ) {
    throw new Error("Invalid AI arguments");
  }

  // 3. Préparer le devis avec le véritable userId
  const preparation = await prepareQuoteForUser(
    userId,
    args.clientName,
    args.serviceName,
    args.quantity
  );

  const modelContent = response.candidates?.[0]?.content;

  if (!modelContent) {
    throw new Error("Missing Gemini response");
  }

  // 4. Envoyer le résultat à Gemini
  const finalResponse = await ai.models.generateContent({
    model: MODEL,
    contents: [
      {
        role: "user",
        parts: [{ text: message }],
      },
      modelContent,
      {
        role: "user",
        parts: [{
          functionResponse: {
            name: "prepare_quote",
            ...(functionCall.id ? { id: functionCall.id } : {}),
            response: preparation,
          },
        }],
      },
    ],
    config: {
      systemInstruction:
        "Réponds en français. " +
        "Les prix sont exprimés en shekels israéliens (₪). " +
        "Utilise seulement les données de l'outil. " +
        "Si une clarification est nécessaire, pose une question. " +
        "Ne dis jamais qu'un devis a été enregistré.",
    },
  });

  return {
    message: finalResponse.text ?? "",
    preparation,
  };
}
