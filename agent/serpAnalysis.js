const db = require('../config/database');
const { googleSearch } = require('./utils/googleSearch');
const { scrapePage } = require('./utils/scraper');
const { classifyWithMini } = require('./utils/openai');
const { sleep } = require('./utils/googleSearch');

async function analyzeSERP(runId) {
    console.log("--- STEP 2: SERP ANALYSIS & CLASSIFICATION ---");

    const today = new Date().toISOString().split('T')[0];
    const [keywords] = await db.query(
        `SELECT id, keyword FROM keywords WHERE status = 'discovered' AND batch_date = ?`,
        [today]
    );

    if (keywords.length === 0) {
        console.log("No new keywords to analyze.");
        return 0;
    }

    let analyzedCount = 0;
    let skippedCount = 0;

    for (const kw of keywords) {
        console.log(`Analyzing SERP for keyword: "${kw.keyword}"`);

        try {
            // Get top 10 results
            const results = await googleSearch(kw.keyword, runId);

            if (!results || results.length === 0) {
                console.log(`No results found for ${kw.keyword}. Marking as mixed.`);
                await updateKeywordStatus(kw.id, 'mixed', 'No search results found to analyze');
                analyzedCount++;
                continue;
            }

            // Scrape top 5 results
            const top5 = results.slice(0, 5);
            const scrapedPages = [];

            for (const result of top5) {
                console.log(`   - Scraping: ${result.link}`);
                const pageData = await scrapePage(result.link);
                scrapedPages.push({
                    url: pageData.url,
                    title: pageData.title || result.title,
                    wordCount: pageData.wordCount || 0,
                    hasTemplates: pageData.hasTemplates || false,
                    hasTools: pageData.hasTools || false,
                    snippet: result.snippet,
                    preview: pageData.contentPreview ? pageData.contentPreview.substring(0, 300) : ''
                });
                // Small delay to prevent scraping blocks
                await sleep(1000);
            }

            const prompt = `You are an SEO analyst for a resume writing company blog (www.eliteresumes.co). 

Analyze these top 5 ranking pages for the keyword: "${kw.keyword}"

PAGE DATA:
${JSON.stringify(scrapedPages, null, 2)}

Classify this keyword into one of these categories:
1. "content_winnable" — Top results are mostly blog posts/articles. We can compete by writing better, more comprehensive content.
2. "tool_based" — Top results are interactive tools, generators, calculators, or apps. A blog post cannot compete.
3. "template_based" — Top results rank primarily because they offer downloadable templates, free documents, or file downloads. A blog post alone cannot compete.
4. "mixed" — Some results are content, some are tools/templates. Partial opportunity.

Rules:
- If 3+ of the top 5 results are tool/template pages -> classify as tool_based or template_based
- If 3+ of the top 5 results are blog/article pages -> classify as content_winnable
- If it's split -> classify as mixed

Respond in JSON:
{
  "classification": "content_winnable|tool_based|template_based|mixed",
  "reason": "Brief explanation",
  "top_pages_summary": ["brief description of each top 5 page"]
}`;

            const aiResult = await classifyWithMini(prompt, runId);

            // Validate classification
            const classification = ['content_winnable', 'tool_based', 'template_based', 'mixed'].includes(aiResult.classification)
                ? aiResult.classification : 'mixed';

            const reason = aiResult.reason || 'AI provided no reason';
            const serpAnalysisNotes = JSON.stringify({
                reason: reason,
                summary: aiResult.top_pages_summary || []
            });

            // Update database
            const status = (classification === 'tool_based' || classification === 'template_based') ? 'skipped' : 'analyzed';

            await db.execute(
                `UPDATE keywords SET serp_type = ?, serp_analysis_notes = ?, status = ? WHERE id = ?`,
                [classification, serpAnalysisNotes, status, kw.id]
            );

            if (status === 'skipped') skippedCount++;
            analyzedCount++;

            console.log(`   -> Classified as: ${classification}. Status: ${status}`);

        } catch (error) {
            console.error(`Error analyzing keyword ${kw.keyword}:`, error.message);
            // On error, mark it analyzed and mixed so we can try to use it anyway, or leave it pending. 
            // We'll mark it pending to try again later if needed.
            await updateKeywordStatus(kw.id, 'mixed', `Error during analysis: ${error.message}`);
        }
    }

    // Update run stats
    if (runId) {
        await db.execute(
            `UPDATE agent_runs SET keywords_analyzed = keywords_analyzed + ?, keywords_skipped = keywords_skipped + ? WHERE id = ?`,
            [analyzedCount, skippedCount, runId]
        );
    }

    console.log(`Step 2 Complete: ${analyzedCount} analyzed, ${skippedCount} skipped.`);
    return analyzedCount;
}

async function updateKeywordStatus(id, type, reason) {
    await db.execute(
        `UPDATE keywords SET serp_type = ?, serp_analysis_notes = ?, status = 'analyzed' WHERE id = ?`,
        [type, reason, id]
    );
}

module.exports = { analyzeSERP };
