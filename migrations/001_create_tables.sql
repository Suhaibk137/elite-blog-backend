CREATE TABLE IF NOT EXISTS keywords (
    id INT AUTO_INCREMENT PRIMARY KEY,
    keyword VARCHAR(500) NOT NULL,
    search_volume VARCHAR(50) DEFAULT 'unknown',
    target_market VARCHAR(100) COMMENT 'india, uae, usa, uk, canada, australia, general',
    serp_type ENUM('content_winnable', 'tool_based', 'template_based', 'mixed', 'pending') DEFAULT 'pending',
    serp_analysis_notes TEXT COMMENT 'Why this keyword was classified this way',
    is_shortlisted BOOLEAN DEFAULT FALSE,
    shortlist_reason TEXT COMMENT 'Why this keyword was shortlisted',
    competitor_analysis TEXT COMMENT 'JSON: top ranking pages analysis',
    blog_generated BOOLEAN DEFAULT FALSE,
    blog_generation_date DATETIME,
    status ENUM('discovered', 'analyzed', 'shortlisted', 'skipped', 'blog_generated', 'published') DEFAULT 'discovered',
    published_url VARCHAR(500) DEFAULT NULL,
    published_date DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    batch_date DATE COMMENT 'The date this keyword was discovered'
);

CREATE TABLE IF NOT EXISTS blogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    keyword_id INT NOT NULL,
    title VARCHAR(500) NOT NULL,
    meta_title VARCHAR(70),
    meta_description VARCHAR(160),
    slug VARCHAR(500),
    content LONGTEXT NOT NULL COMMENT 'Full HTML blog content',
    word_count INT,
    headings_structure TEXT COMMENT 'JSON: H1, H2, H3 structure',
    internal_links TEXT COMMENT 'JSON: suggested internal links to existing blogs',
    faq_section TEXT COMMENT 'JSON: FAQ questions and answers',
    target_market VARCHAR(100),
    status ENUM('draft', 'reviewed', 'published') DEFAULT 'draft',
    published_url VARCHAR(500) DEFAULT NULL,
    published_date DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (keyword_id) REFERENCES keywords(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS existing_blogs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(500) NOT NULL,
    url VARCHAR(500) NOT NULL,
    target_keyword VARCHAR(500),
    target_market VARCHAR(100),
    date_added TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS agent_runs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    run_date DATE NOT NULL,
    keywords_discovered INT DEFAULT 0,
    keywords_analyzed INT DEFAULT 0,
    keywords_shortlisted INT DEFAULT 0,
    keywords_skipped INT DEFAULT 0,
    blogs_generated INT DEFAULT 0,
    total_search_api_calls INT DEFAULT 0,
    total_ai_api_calls INT DEFAULT 0,
    estimated_cost_usd DECIMAL(10,4) DEFAULT 0,
    status ENUM('running', 'completed', 'failed') DEFAULT 'running',
    error_log TEXT,
    started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);
