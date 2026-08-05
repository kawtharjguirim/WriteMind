"""Catalogue statique des blocs disponibles dans AI Studio. Comme pour
app/data/templates.py et app/data/plans.py: le contenu (libelles,
description, champs de config) est le meme pour tout le monde, donc un
simple dict Python suffit — pas de table en base."""

BLOCKS = [
    {
        "type": "start",
        "label": "Start",
        "description": "Entry point of the workflow. Provide the initial text or brief.",
        "icon": "Play",
        "config_fields": [
            {"key": "input_text", "label": "Initial text", "type": "textarea"},
        ],
    },
    {
        "type": "writer",
        "label": "AI Writer",
        "description": "Writes content from a brief.",
        "icon": "PenLine",
        "config_fields": [
            {"key": "brief", "label": "Brief (optional — uses the text so far if empty)", "type": "textarea"},
        ],
    },
    {
        "type": "knowledge_base",
        "label": "Knowledge Base",
        "description": "Searches your uploaded documents (RAG) and answers using them.",
        "icon": "Sparkles",
        "config_fields": [
            {"key": "query", "label": "Query (optional — uses the text so far if empty)", "type": "text"},
        ],
    },
    {
        "type": "web_search",
        "label": "Web Search",
        "description": "Searches the web for recent information. Requires TAVILY_API_KEY.",
        "icon": "Globe",
        "config_fields": [
            {"key": "query", "label": "Query (optional — uses the text so far if empty)", "type": "text"},
        ],
    },
    {
        "type": "summarizer",
        "label": "Summarizer",
        "description": "Summarizes the current text.",
        "icon": "FileText",
        "config_fields": [
            {
                "key": "length",
                "label": "Target length",
                "type": "select",
                "options": ["a short paragraph", "3 bullet points", "one sentence"],
            },
        ],
    },
    {
        "type": "rewriter",
        "label": "Rewriter",
        "description": "Rewrites the current text for clarity and flow.",
        "icon": "Repeat",
        "config_fields": [],
    },
    {
        "type": "humanizer",
        "label": "Humanizer",
        "description": "Makes the current text read as naturally human-written.",
        "icon": "Wand2",
        "config_fields": [
            {
                "key": "intensity",
                "label": "Intensity",
                "type": "select",
                "options": ["light", "moderate", "deep"],
            },
            {
                "key": "tone",
                "label": "Tone",
                "type": "select",
                "options": ["professional", "casual", "academic"],
            },
        ],
    },
    {
        "type": "translator",
        "label": "Translator",
        "description": "Translates the current text.",
        "icon": "Languages",
        "config_fields": [
            {"key": "target_language", "label": "Target language", "type": "text"},
        ],
    },
    {
        "type": "style_adapter",
        "label": "Style Adapter",
        "description": "Rewrites the current text to match a described writing style.",
        "icon": "Palette",
        "config_fields": [
            {"key": "style_description", "label": "Style description", "type": "textarea"},
        ],
    },
    {
        "type": "reviewer",
        "label": "Reviewer",
        "description": "Reviews the current text and returns feedback (doesn't change the text).",
        "icon": "CheckCircle2",
        "config_fields": [],
    },
    {
        "type": "citation_generator",
        "label": "Citation Generator",
        "description": "Appends a references section from sources gathered by earlier Knowledge Base blocks.",
        "icon": "BookMarked",
        "config_fields": [],
    },
    {
        "type": "export",
        "label": "Export",
        "description": "Packages the final text in the chosen format.",
        "icon": "Download",
        "config_fields": [
            {
                "key": "format",
                "label": "Format",
                "type": "select",
                "options": ["markdown", "plain_text", "pdf"],
            },
        ],
    },
]
