const db = require('../config/database');
const { discoverKeywords } = require('./keywordDiscovery');
const { analyzeSERP } = require('./serpAnalysis');
const { shortlistKeywords } = require('./keywordShortlist');
const { analyzeCompetitors } = require('./competitorAnalysis');
const { generateBlogs } = require('./blogGenerator');

async function runAgent() {
    let runId = null;
    try {
        console.log("=====================================");
        console.log("   ELITE SEO AGENT WORKFLOW START");
        console.log("=====================================");

        const today = new Date().toISOString().split('T')[0];

        // Check if there's already a run today 
        // We can run multiple times a day manually, but let's just create a new run record.
        const [result] = await db.execute(
            `INSERT INTO agent_runs (run_date, status) VALUES (?, 'running')`,
            [today]
        );
        runId = result.insertId;

        // Step 1: Discover 10 new keywords
        await discoverKeywords(runId);

        // Step 2: Analyze SERP for all discovered keywords to classify them
        await analyzeSERP(runId);

        // Step 3: Shortlist best 2-3 keywords from the winnable ones
        await shortlistKeywords(runId, 2);

        // Step 4: Competitor analysis for the shortlisted ones
        await analyzeCompetitors(runId);

        // Step 5: Write the blogs
        await generateBlogs(runId);

        // Complete the run
        await db.execute(
            `UPDATE agent_runs SET status = 'completed', completed_at = NOW() WHERE id = ?`,
            [runId]
        );

        console.log("=====================================");
        console.log("   AGENT WORKFLOW COMPLETED! ");
        console.log("=====================================");

        return { success: true, message: 'Agent workflow completed successfully', runId };

    } catch (error) {
        console.error("FATAL AGENT ERROR:", error);

        if (runId) {
            await db.execute(
                `UPDATE agent_runs SET status = 'failed', error_log = ?, completed_at = NOW() WHERE id = ?`,
                [error.message, runId]
            );
        }

        return { success: false, error: error.message };
    }
}

// Allow direct execution from CLI
if (require.main === module) {
    runAgent().then(() => {
        process.exit(0);
    });
}

module.exports = { runAgent };
