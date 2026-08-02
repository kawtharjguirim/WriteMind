from pydantic import BaseModel


class ExtractedTextOut(BaseModel):
    text: str
    status: str  # "indexed" | "empty" | "unsupported" | "failed" (memes valeurs que la Knowledge Base)
