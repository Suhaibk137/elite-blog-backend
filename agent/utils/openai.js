const OpenAI = require('openai');
const costTracker = require('./costTracker');

require('dotenv').config();

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function classifyWithMini(prompt, runId = null) {
    if (!process.env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is missing');
    }

    try {
        const response = await openai.chat.completions.create({
            model: 'gpt-4o-mini',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.3,
            response_format: { type: 'json_object' }
        });

        if (runId) {
            await costTracker.logAiCall(runId, 'gpt-4o-mini');
        }

        // Delay to avoid rate limits
        await sleep(1000);

        return JSON.parse(response.choices[0].message.content);
    } catch (error) {
        console.error("OpenAI API Error (Mini):", error.message);
        throw error;
    }
}

async function generateBlogText(prompt, runId = null) {
    if (!process.env.OPENAI_API_KEY) {
        throw new Error('OPENAI_API_KEY is missing');
    }

    try {
        const response = await openai.chat.completions.create({
            model: 'gpt-4o',
            messages: [{ role: 'user', content: prompt }],
            temperature: 0.7,
            max_tokens: 4000
        });

        if (runId) {
            await costTracker.logAiCall(runId, 'gpt-4o');
        }

        // Delay to avoid rate limits
        await sleep(1000);

        // the output might be surrounded by markdown ```json\n \n``` block so strip it if needed
        let content = response.choices[0].message.content.trim();
        if (content.startsWith('```json')) {
            content = content.replace(/^```json/, '').replace(/```$/, '').trim();
        } else if (content.startsWith('```')) {
            content = content.replace(/^```/, '').replace(/```$/, '').trim();
        }

        return JSON.parse(content);
    } catch (error) {
        console.error("OpenAI API Error (4o):", error.message);
        throw error;
    }
}

module.exports = {
    classifyWithMini,
    generateBlogText
};
