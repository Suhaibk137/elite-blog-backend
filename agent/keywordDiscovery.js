const db = require('../config/database');
const { googleSearch } = require('./utils/googleSearch');
const { classifyWithMini } = require('./utils/openai');

const CATEGORIES = [
    { topic: "Resume writing tips & formats", markets: ["India", "UAE", "USA", "UK", "Canada", "Australia"] },
    { topic: "ATS resume optimization", markets: ["general"] },
    { topic: "LinkedIn profile optimization", markets: ["general"] },
    { topic: "Job portal optimization (Naukri, Indeed, Bayt, LinkedIn)", markets: ["India", "UAE", "general"] },
    { topic: "Career portfolio tips", markets: ["general"] },
    { topic: "Cover letter writing", markets: ["general"] },
    { topic: "Interview preparation", markets: ["general"] },
    { topic: "Job search strategies", markets: ["India", "UAE", "USA", "UK", "Canada", "Australia"] },
    { topic: "Industry-specific resume advice (IT, engineering, healthcare, finance, marketing)", markets: ["general"] }
];

async function discoverKeywords(runId) {
    console.log("--- STEP 1: KEYWORD DISCOVERY ---");

    // Pick 2 random topics daily
    const shuffledCategories = CATEGORIES.sort(() => 0.5 - Math.random());
    const selectedCategories = shuffledCategories.slice(0, 2);

    let allDiscoveredKeywords = [];

    // Get existing keywords to avoid duplicates
    const [existingRows] = await db.query(`SELECT keyword FROM keywords`);
    const existingKeywordsSet = new Set(existingRows.map(r => r.keyword.toLowerCase()));

    for (const cat of selectedCategories) {
        const market = cat.markets[Math.floor(Math.random() * cat.markets.length)];
        const seedQuery = `${cat.topic} ${market !== 'general' ? market : ''}`.trim();

        console.log(`Searching seed topic: "${seedQuery}"`);

        let searchResults = [];
        try {
            searchResults = await googleSearch(`"${seedQuery}" blog`, runId);
        } catch (error) {
            console.error(`Google search failed for ${seedQuery}`, error.message);
            continue;
        }

        const snippets = searchResults.map(r => `Title: ${r.title}\nSnippet: ${r.snippet}`).join("\n\n");

        const prompt = `You are an SEO analyst for a resume writing company blog (www.eliteresumes.co).
We are looking for long-tail, low-competition keywords related to our services.
Seed Topic: ${seedQuery}
Target Market: ${market}

Here are some search results for inspiration:
${snippets}

Based on this, suggest 5 highly relevant, specific long-tail keyword ideas that our potential customers might search for. 
Ensure they are natural search queries, e.g., "ATS resume format for structural engineers in UAE" or "how to update LinkedIn profile 2026".

Respond in JSON ONLY:
{
  "keywords": [
    { "keyword": "...", "search_intent": "..." }
  ]
}`;

        try {
            const result = await classifyWithMini(prompt, runId);
            if (result && result.keywords) {
                for (const kw of result.keywords) {
                    const phrase = kw.keyword.trim().toLowerCase();
                    if (!existingKeywordsSet.has(phrase)) {
                        allDiscoveredKeywords.push({
                            keyword: phrase,
                            market: market
                        });
                        existingKeywordsSet.add(phrase);
                    }
                }
            }
        } catch (error) {
            console.error(`Error classifying keywords for seed ${seedQuery}`, error.message);
        }
    }

    // Limit to 10 total new keywords max per day
    const keywordsToSave = allDiscoveredKeywords.slice(0, 10);
    const today = new Date().toISOString().split('T')[0];

    console.log(`Saving ${keywordsToSave.length} new keywords to database...`);

    let savedCount = 0;
    for (const kw of keywordsToSave) {
        await db.execute(
            `INSERT INTO keywords (keyword, target_market, status, batch_date) VALUES (?, ?, 'discovered', ?)`,
            [kw.keyword, kw.market, today]
        );
        savedCount++;
    }

    if (runId) {
        await db.execute(
            `UPDATE agent_runs SET keywords_discovered = keywords_discovered + ? WHERE id = ?`,
            [savedCount, runId]
        );
    }

    console.log(`Step 1 Complete: ${savedCount} keywords discovered.`);
    return savedCount;
}

module.exports = { discoverKeywords };
