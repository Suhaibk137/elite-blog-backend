const axios = require('axios');
const costTracker = require('./costTracker');

// Serper gives 2500 free searches limit protection
const MAX_SEARCH_CALLS_PER_DAY = 2500;

// A sleep utility to avoid rate limits
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function googleSearch(query, runId = null) {
    if (!process.env.SERPER_API_KEY) {
        throw new Error('SERPER_API_KEY missing');
    }

    // Check budget before making calls
    if (runId) {
        const callsToday = await costTracker.getSearchCallsToday();
        if (callsToday >= MAX_SEARCH_CALLS_PER_DAY) {
            throw new Error(`Daily quota reached for Google Search API (${MAX_SEARCH_CALLS_PER_DAY} calls). Stopping to prevent charges.`);
        }
    }

    let response;
    try {
        response = await axios.post('https://google.serper.dev/search',
            JSON.stringify({ q: query, num: 10 }),
            {
                headers: {
                    'X-API-KEY': process.env.SERPER_API_KEY,
                    'Content-Type': 'application/json'
                }
            }
        );

        // Track API call if tracked
        if (runId) {
            await costTracker.logSearchCall(runId);
        }

    } catch (error) {
        console.error(`Serper Search API Error for query "${query}":`, error.response ? error.response.data : error.message);
        throw error;
    }

    // Add slight delay to avoid rate limit issues
    await sleep(1000);

    // Serper returns organic results in response.data.organic
    return response.data.organic || [];
}

module.exports = {
    googleSearch,
    sleep
};
