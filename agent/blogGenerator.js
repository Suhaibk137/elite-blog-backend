const db = require('../config/database');
const { generateBlogText } = require('./utils/openai');

async function generateBlogs(runId) {
    console.log("--- STEP 5: BLOG CONTENT GENERATION ---");

    const [keywords] = await db.query(
        `SELECT id, keyword, target_market, competitor_analysis 
         FROM keywords 
         WHERE status = 'shortlisted' AND competitor_analysis IS NOT NULL AND blog_generated = FALSE`
    );

    if (keywords.length === 0) {
        console.log("No shortlisted keywords ready for blog generation.");
        return 0;
    }

    // Existing blogs to interlink
    const [existingBlogs] = await db.query(`SELECT title, url FROM existing_blogs`);

    let blogsGenerated = 0;

    for (const kw of keywords) {
        console.log(`Generating blog for keyword: "${kw.keyword}" (Market: ${kw.target_market})`);

        const compAnalysis = kw.competitor_analysis ? JSON.parse(kw.competitor_analysis) : {};
        const recommendedWordCount = compAnalysis.recommended_word_count || 1500;

        const prompt = `You are an expert SEO content writer for Elite Resumes (www.eliteresumes.co), a professional resume writing and career services company. 

Write a complete, SEO-optimized blog post for the keyword: "${kw.keyword}"
Target market: ${kw.target_market}

COMPETITOR ANALYSIS:
${kw.competitor_analysis}

OUR EXISTING BLOGS (for internal linking):
${JSON.stringify(existingBlogs)}

REQUIREMENTS:
1. Write ~${recommendedWordCount} words of high-quality, expert content.
2. Use proper heading hierarchy: one H1 (with keyword), multiple H2s and H3s.
3. Include the target keyword naturally in: H1, first paragraph, 2-3 H2s, meta title, meta description.
4. Cover ALL "must_cover_topics" from competitor analysis.
5. Fill ALL "content_gaps" identified — this is how we beat competitors.
6. Address ALL FAQ questions in a dedicated FAQ section at the end.
7. Include 2-3 internal links to our existing blogs where relevant (use actual URLs from the list provided).
8. Write in a professional but friendly tone.
9. Include practical, actionable advice (not generic fluff).
10. If the target market is specific (e.g., UAE), include country-specific details, job market info, and cultural considerations.
11. End with a subtle CTA mentioning Elite Resumes' professional services.

OUTPUT FORMAT IN JSON ONLY:
{
  "title": "Blog post title (with keyword)",
  "meta_title": "SEO title under 60 chars",
  "meta_description": "Meta description under 155 chars with keyword",
  "slug": "url-friendly-slug",
  "content": "FULL HTML blog content with proper <h1>, <h2>, <h3>, <p>, <ul>, <li>, <strong>, <a href> tags. Do not wrap HTML in markdown blocks inside the json string, just a plain string of HTML.",
  "word_count": 2000,
  "headings": ["H1: ...", "H2: ...", "H3: ..."],
  "internal_links_used": ["url1", "url2"],
  "faq": [{"question": "...", "answer": "..."}]
}`;

        try {
            const result = await generateBlogText(prompt, runId);

            // Save to blogs table
            await db.execute(
                `INSERT INTO blogs (
                    keyword_id, title, meta_title, meta_description, slug, 
                    content, word_count, headings_structure, internal_links, faq_section, 
                    target_market, status
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft')`,
                [
                    kw.id,
                    result.title,
                    result.meta_title,
                    result.meta_description,
                    result.slug,
                    result.content,
                    result.word_count || 0,
                    JSON.stringify(result.headings || []),
                    JSON.stringify(result.internal_links_used || []),
                    JSON.stringify(result.faq || []),
                    kw.target_market
                ]
            );

            // Update keyword table
            await db.execute(
                `UPDATE keywords SET blog_generated = TRUE, status = 'blog_generated', blog_generation_date = NOW() WHERE id = ?`,
                [kw.id]
            );

            blogsGenerated++;
            console.log(`   -> Blog generated successfully! Slug: /${result.slug}`);

        } catch (error) {
            console.error(`Error generating blog for ${kw.keyword}:`, error.message);
        }
    }

    if (runId) {
        await db.execute(
            `UPDATE agent_runs SET blogs_generated = blogs_generated + ? WHERE id = ?`,
            [blogsGenerated, runId]
        );
    }

    console.log(`Step 5 Complete: ${blogsGenerated} blogs generated.`);
    return blogsGenerated;
}

module.exports = { generateBlogs };
