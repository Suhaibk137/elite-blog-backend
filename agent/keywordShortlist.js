const db = require('../config/database');
const { classifyWithMini } = require('./utils/openai');

async function shortlistKeywords(runId, count = 2) {
    console.log("--- STEP 3: KEYWORD SHORTLISTING ---");

    const today = new Date().toISOString().split('T')[0];

    // Get all analyzed keywords (content_winnable or mixed)
    const [keywords] = await db.query(
        `SELECT id, keyword, target_market, serp_type, serp_analysis_notes 
         FROM keywords 
         WHERE status = 'analyzed' AND batch_date = ?`,
        [today]
    );

    if (keywords.length === 0) {
        console.log("No analyzable keywords found to shortlist.");
        return 0;
    }

    // Get existing blogs to avoid duplicate topics
    const [existingBlogs] = await db.query(`SELECT title, url, target_keyword FROM existing_blogs`);

    console.log(`Selecting best ${count} keywords out of ${keywords.length} available...`);

    const prompt = `You are an SEO strategist for www.eliteresumes.co (a resume writing and career services company).

From these keywords, shortlist the best ${count} that we should write blog posts for TODAY.

AVAILABLE KEYWORDS AND SERP ANALYSIS:
${JSON.stringify(keywords.map(k => ({
        keyword: k.keyword,
        market: k.target_market,
        type: k.serp_type,
        competitiveness: k.serp_analysis_notes
    })), null, 2)}

OUR EXISTING PUBLISHED BLOGS (DO NOT duplicate these topics):
${JSON.stringify(existingBlogs, null, 2)}

Selection criteria:
1. Pick keywords where we can realistically rank — look for weak competitors or "content_winnable" types.
2. Pick keywords relevant to our services (resume writing, LinkedIn optimization, job portals, career portfolios).
3. Avoid keywords where we already have a published blog.
4. Prefer keywords with clear commercial intent (people who might need our services).
5. Prefer a mix of markets if possible.

Respond in JSON:
{
  "shortlisted": [
    {
      "keyword": "exact keyword string from the list",
      "reason": "Why this keyword was selected over others",
      "content_angle": "Suggested angle/approach for the blog post"
    }
  ],
  "skipped": [
    {
      "keyword": "exact keyword string",
      "reason": "Why this was skipped"
    }
  ]
}`;

    let shortlistedCount = 0;

    try {
        const result = await classifyWithMini(prompt, runId);

        if (result && result.shortlisted && Array.isArray(result.shortlisted)) {
            for (const short of result.shortlisted) {
                // Find the DB ID for this keyword
                const kwMatch = keywords.find(k => k.keyword === short.keyword);
                if (kwMatch) {
                    await db.execute(
                        `UPDATE keywords 
                         SET is_shortlisted = TRUE, status = 'shortlisted', shortlist_reason = ? 
                         WHERE id = ?`,
                        [JSON.stringify({ reason: short.reason, angle: short.content_angle }), kwMatch.id]
                    );
                    shortlistedCount++;
                    console.log(`   -> Shortlisted: "${kwMatch.keyword}" - Angle: ${short.content_angle}`);
                }
            }
        }

        // Specifically mark skipped
        if (result && result.skipped && Array.isArray(result.skipped)) {
            for (const skip of result.skipped) {
                const kwMatch = keywords.find(k => k.keyword === skip.keyword);
                if (kwMatch) {
                    await db.execute(
                        `UPDATE keywords SET status = 'skipped', shortlist_reason = ? WHERE id = ?`,
                        [skip.reason, kwMatch.id]
                    );
                }
            }
        }

    } catch (error) {
        console.error("Error shortlisting keywords:", error.message);

        // Fallback: just pick the first few content_winnable ones
        console.log("Using fallback random shortlisting due to error.");
        let winnables = keywords.filter(k => k.serp_type === 'content_winnable').slice(0, count);
        if (winnables.length < count) {
            winnables = keywords.slice(0, count);
        }

        for (const w of winnables) {
            await db.execute(
                `UPDATE keywords SET is_shortlisted = TRUE, status = 'shortlisted', shortlist_reason = ? WHERE id = ?`,
                ['Fallback selection due to AI error', w.id]
            );
            shortlistedCount++;
            console.log(`   -> Fallback Shortlisted: "${w.keyword}"`);
        }
    }

    if (runId) {
        await db.execute(
            `UPDATE agent_runs SET keywords_shortlisted = keywords_shortlisted + ? WHERE id = ?`,
            [shortlistedCount, runId]
        );
    }

    console.log(`Step 3 Complete: ${shortlistedCount} keywords shortlisted.`);
    return shortlistedCount;
}

module.exports = { shortlistKeywords };
