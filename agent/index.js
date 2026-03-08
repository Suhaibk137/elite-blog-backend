const db = require('../config/database');
const { discoverKeywords } = require('./keywordDiscovery');
const { analyzeSERP } = require('./serpAnalysis');
const { shortlistKeywords } = require('./keywordShortlist');
const { analyzeCompetitors } = require('./competitorAnalysis');
const { generateBlogs } = require('./blogGenerator');

async function logProgress(runId, message) {
    try {
        await db.execute(
            `INSERT INTO agent_logs (run_id, message, created_at) VALUES (?, ?, NOW())`,
            [runId, message]
        );
        console.log(`[LOG] ${message}`);
    } catch (err) {
        console.error('Error logging progress:', err.message);
    }
}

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
        await logProgress(runId, '🚀 Agent started - Initializing workflow');

        // Step 1: Discover 10 new keywords
        await logProgress(runId, '🔍 Step 1/5: Discovering new keywords...');
        await discoverKeywords(runId);
        await logProgress(runId, '✅ Keywords discovered - Moving to SERP analysis');

        // Step 2: Analyze SERP for all discovered keywords to classify them
        await logProgress(runId, '📊 Step 2/5: Analyzing SERP competition...');
        await analyzeSERP(runId);
        await logProgress(runId, '✅ SERP analysis complete - Shortlisting winners');

        // Step 3: Shortlist best 2-3 keywords from the winnable ones
        await logProgress(runId, '⭐ Step 3/5: Shortlisting best keywords...');
        await shortlistKeywords(runId, 2);
        await logProgress(runId, '✅ Keywords shortlisted - Analyzing competitors');

        // Step 4: Competitor analysis for the shortlisted ones
        await logProgress(runId, '🔎 Step 4/5: Analyzing competitor content...');
        await analyzeCompetitors(runId);
        await logProgress(runId, '✅ Competitor analysis done - Generating blogs');

        // Step 5: Write the blogs
        await logProgress(runId, '✍️ Step 5/5: Generating blog posts with AI...');
        await generateBlogs(runId);
        await logProgress(runId, '✅ Blog generation complete');

        // Complete the run
        await db.execute(
            `UPDATE agent_runs SET status = 'completed', completed_at = NOW() WHERE id = ?`,
            [runId]
        );
        await logProgress(runId, '🎉 Workflow completed successfully!');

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
            await logProgress(runId, `❌ Error: ${error.message}`);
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
