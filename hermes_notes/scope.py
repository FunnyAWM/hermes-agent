"""Which notes tree an agent role owns.

Bot conversations keep ``<home>/notes``; Super Agent workers keep
``<home>/super-agent/notes``. Neither prompt index nor lifecycle pass crosses
over, so each side only ever sees notes it wrote itself. ``SOUL.md`` stays at
the profile home root and is the one file both roles share.
"""

from __future__ import annotations

from pathlib import Path

#: Session label of Super Agent managed workers (``gateway/session_policy.py``),
#: which is also the ``agent.platform`` those workers run under.
MANAGED_WORKER_PLATFORM = "managed_worker"
#: Sub-home that holds the Super Agent's notes (``<home>/super-agent/notes``).
SUPER_AGENT_HOME_DIRNAME = "super-agent"


def is_super_agent(platform: object) -> bool:
    """Whether a session platform belongs to the Super Agent rather than Bot chat."""
    return platform == MANAGED_WORKER_PLATFORM


def notes_home(home: Path | str, platform: object = "") -> Path:
    """The home whose ``notes/`` tree this role reads, writes and expires.

    Pass the value returned by the caller's own home lookup; this helper never
    resolves ``~/.hermes`` itself so profile scoping stays at the call site.
    """
    base = Path(home)
    return base / SUPER_AGENT_HOME_DIRNAME if is_super_agent(platform) else base
