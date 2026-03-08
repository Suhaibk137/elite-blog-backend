const db = require('../config/database');
const { googleSearch } = require('./utils/googleSearch');
const { scrapePage } = require('./utils/scraper');
const { classifyWithMini } = require('./utils/openai');
const { sleep } = require('./utils/googleSearch');

async function analyzeCompetitors(runId) {
    console.log("--- STEP 4: COMPETITOR DEEP ANALYSIS ---");

    const [keywords] = await db.query(
        `SELECT id, keyword FROM keywords WHERE status = 'shortlisted' AND competitor_analysis IS NULL`
    );

    if (keywords.length === 0) {
        console.log("No new shortlisted keywords require competitor analysis.");
        return 0;
    }

    let analyzedCount = 0;

    for (const kw of keywords) {
        console.log(`Deep analyzing competitors for: "${kw.keyword}"`);

        try {
            // Fetch fresh search results for the deep analysis since we didn't store the full HTML payload in step 2
            const results = await googleSearch(kw.keyword, runId);

            if (!results || results.length === 0) {
                await db.execute(
                    `UPDATE keywords SET competitor_analysis = ? WHERE id = ?`,
                    [JSON.stringify({ error: "No search results to analyze" }), kw.id]
                );
                continue;
            }

            const top3 = results.slice(0, 3);
            const scrapedPages = [];

            for (const result of top3) {
                console.log(`   - Scraping for depth: ${result.link}`);
                const pageData = await scrapePage(result.link);
                scrapedPages.push({
                    url: pageData.url,
                    title: pageData.title || result.title,
                    headings: pageData.headings,
                    wordCount: pageData.wordCount,
                    content_summary: pageData.contentPreview
                });
                await sleep(1000);
            }

            const prompt = `Analyze these top-ranking pages for the keyword: "${kw.keyword}"

SCRAPED CONTENT:
${JSON.stringify(scrapedPages, null, 2)}

Identify:
1. Common topics all top pages cover (MUST include in our blog)
2. Gaps — topics/questions they miss that we should cover
3. Content quality issues (outdated info, thin sections, poor formatting)
4. Average word count of top pages
5. FAQ questions from "People Also Ask" or common questions in the content

Respond in JSON ONLY:
{
  "must_cover_topics": ["..."],
  "content_gaps": ["..."],
  "competitor_weaknesses": ["..."],
  "avg_word_count": 1500,
  "recommended_word_count": 2000,
  "faq_questions": ["..."],
  "suggested_headings": ["H2: ...", "H3: ..."]
}`;

            const analysisResult = await classifyWithMini(prompt, runId);

            // Generate full JSON for DB
            const analysisString = JSON.stringify(analysisResult);

            await db.execute(
                `UPDATE keywords SET competitor_analysis = ? WHERE id = ?`,
                [analysisString, kw.id]
            );

            analyzedCount++;
            console.log(`   -> Analysis complete. Recommended words: ${analysisResult.recommended_word_count || 1500}`);

        } catch (error) {
            console.error(`Error analyzing competitors for ${kw.keyword}:`, error.message);
        }
    }

    console.log(`Step 4 Complete: ${analyzedCount} competitor profiles analyzed.`);
    return analyzedCount;
}

module.exports = { analyzeCompetitors };
