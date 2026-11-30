
import "dotenv/config";
import { prepareQuoteForUser } from "../services/quote-preparation.service.js";
import { pool } from "../config/db.js";

async function main() {
  try {
    const result = await prepareQuoteForUser(
      "2",                    // Demo User (test local uniquement)
      "Noam Levi",            // Client
      "Website Development",  // Prestation
      1                       // Quantité
    );

    console.log("Résultat de la préparation :");
    console.log(JSON.stringify(result, null, 2));
  } catch (error) {
    console.error("Erreur :", error);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

await main();
