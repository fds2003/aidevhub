-- AI Dev Hub D1 Database Schema

-- 工具表
CREATE TABLE IF NOT EXISTS tools (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    tagline TEXT,
    description TEXT,
    logo TEXT,
    website TEXT,
    pricing TEXT,
    categories TEXT,
    features TEXT,
    affiliate_link TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_tools_slug ON tools(slug);
CREATE INDEX idx_tools_categories ON tools(categories);

-- 博客文章表
CREATE TABLE IF NOT EXISTS posts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    excerpt TEXT,
    content TEXT,
    cover_image TEXT,
    author TEXT,
    categories TEXT,
    tags TEXT,
    reading_time INTEGER,
    published INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_posts_slug ON posts(slug);
CREATE INDEX idx_posts_published ON posts(published);

-- 工作流表
CREATE TABLE IF NOT EXISTS workflows (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    description TEXT,
    content TEXT,
    steps TEXT,
    difficulty TEXT,
    category TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- 点击追踪表
CREATE TABLE IF NOT EXISTS clicks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    tool_slug TEXT,
    source TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_clicks_tool ON clicks(tool_slug);

-- Advent With Friends 日历表
CREATE TABLE IF NOT EXISTS advent_calendars (
    id TEXT PRIMARY KEY,
    owner_key TEXT NOT NULL,
    owner_name TEXT NOT NULL,
    theme TEXT DEFAULT 'cozy',
    prompt TEXT DEFAULT '',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Advent With Friends 24扇门留言表
CREATE TABLE IF NOT EXISTS advent_doors (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    calendar_id TEXT NOT NULL,
    day INTEGER NOT NULL,
    author_name TEXT NOT NULL,
    message TEXT NOT NULL,
    emoji TEXT DEFAULT '🎁',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(calendar_id, day)
);

CREATE INDEX IF NOT EXISTS idx_advent_doors_calendar ON advent_doors(calendar_id);
