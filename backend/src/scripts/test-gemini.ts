
import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const apiKey = process.env.GEMINI_API_KEY;

if (!apiKey) {
  throw new Error("GEMINI_API_KEY is missing");
}

const ai = new GoogleGenAI({ apiKey });

async function main() {
  try {
    const response = await ai.models.generateContent({
     model: "gemini-3.5-flash-lite",
      contents:
        "Réponds en français en une phrase : à quoi sert un assistant IA dans un CRM ?",
    });

    console.log("Réponse de Gemini :");
    console.log(response.text);
  } catch (error) {
    console.error("Erreur Gemini :", error);
    process.exitCode = 1;
  }
}

await main();
