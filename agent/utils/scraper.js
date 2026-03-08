const axios = require('axios');
const cheerio = require('cheerio');

async function scrapePage(url) {
    try {
        const { data } = await axios.get(url, {
            timeout: 10000, // 10 seconds max timeout
            headers: { 'User-Agent': 'Mozilla/5.0 (compatible; EliteBot/1.0)' }
        });
        const $ = cheerio.load(data);

        // Remove scripts, styles, nav, footer, header to focus on main content
        $('script, style, nav, footer, header, aside, .sidebar, .nav, .menu').remove();

        const headings = [];
        $('h1, h2, h3').each((_, el) => {
            headings.push({ tag: el.tagName.toUpperCase(), text: $(el).text().trim() });
        });

        // Remove multiple spaces and newlines
        const bodyText = $('body').text().replace(/\s+/g, ' ').trim();
        // Approximation of word count
        const wordCount = bodyText.split(' ').filter(w => w.length > 0).length;

        // Detect templates/tools based on classes, links, forms
        const hasTemplates = $('a[href*="download"], a[href*="template"], .download-btn, .template, a[download]').length > 0;
        const hasTools = $('form, [class*="calculator"], [class*="generator"], [class*="tool"], canvas, [class*="builder"], input[type="text"]').length > 0;

        return {
            url,
            title: $('title').text().trim(),
            headings,
            wordCount,
            hasTemplates,
            hasTools,
            contentPreview: bodyText.substring(0, 2000) // First 2000 chars for AI analysis
        };
    } catch (error) {
        console.warn(`Could not scrape ${url}: ${error.message}`);
        return { url, error: error.message };
    }
}

module.exports = { scrapePage };
