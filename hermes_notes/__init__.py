"""Profile-scoped Markdown notes used by the system prompt index."""

from .scope import MANAGED_WORKER_PLATFORM, is_super_agent, notes_home
from .store import (
    CATEGORY_DISPLAY_NAMES,
    DEFAULT_HARD_LIMIT,
    DEFAULT_SOFT_LIMIT,
    WRITABLE_CATEGORIES,
    NoteEntry,
    NotesStore,
)

__all__ = [
    "CATEGORY_DISPLAY_NAMES",
    "DEFAULT_HARD_LIMIT",
    "DEFAULT_SOFT_LIMIT",
    "MANAGED_WORKER_PLATFORM",
    "WRITABLE_CATEGORIES",
    "NoteEntry",
    "NotesStore",
    "is_super_agent",
    "notes_home",
]
