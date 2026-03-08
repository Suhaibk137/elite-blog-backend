const db = require('../../config/database');

// Define estimated costs per call
const COST_PER_SEARCH_CALL = 0.0015; // Serper cost per call after 2500 free ($1.5/1k)
const COST_PER_MINI_CALL = 0.001;  // GPT-4o Mini
const COST_PER_4O_CALL = 0.03;     // GPT-4o for long output

class CostTracker {

    async getSearchCallsToday() {
        // We track this per run_date on the agent_runs table
        // But for safety, across all runs today
        const today = new Date().toISOString().split('T')[0];
        const [rows] = await db.execute(
            `SELECT SUM(total_search_api_calls) as total_calls FROM agent_runs WHERE run_date = ?`,
            [today]
        );
        return rows[0].total_calls || 0;
    }

    async logSearchCall(runId) {
        await db.execute(
            `UPDATE agent_runs 
             SET total_search_api_calls = total_search_api_calls + 1,
                 estimated_cost_usd = estimated_cost_usd + ?
             WHERE id = ?`,
            [COST_PER_SEARCH_CALL, runId]
        );
    }

    async logAiCall(runId, modelType) {
        const cost = (modelType === 'gpt-4o') ? COST_PER_4O_CALL : COST_PER_MINI_CALL;
        await db.execute(
            `UPDATE agent_runs 
             SET total_ai_api_calls = total_ai_api_calls + 1,
                 estimated_cost_usd = estimated_cost_usd + ?
             WHERE id = ?`,
            [cost, runId]
        );
    }
}

module.exports = new CostTracker();
