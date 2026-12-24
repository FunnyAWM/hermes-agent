"""Bot and Super Agent notes live in separate trees; only SOUL.md is shared."""

from pathlib import Path

from hermes_notes import MANAGED_WORKER_PLATFORM, NotesStore, is_super_agent, notes_home


def test_notes_home_maps_only_managed_workers_to_their_own_tree():
    assert is_super_agent(MANAGED_WORKER_PLATFORM) is True
    for platform in ("", "cli", "tui", "gui", "telegram"):
        assert is_super_agent(platform) is False
        assert notes_home(Path("/home"), platform) == Path("/home")
    assert notes_home(Path("/home"), MANAGED_WORKER_PLATFORM) == Path("/home/super-agent")


def test_store_trees_are_mutually_invisible(tmp_path):
    bot = NotesStore(notes_home(tmp_path))
    super_agent = NotesStore(notes_home(tmp_path, MANAGED_WORKER_PLATFORM))
    for store, name in ((bot, "BOTNOTE"), (super_agent, "SANOTE")):
        path = store.note_path("work", name.lower())
        path.parent.mkdir(parents=True)
        path.write_text(f"---\nname: {name}\ndescription: {name} summary\n---\n", encoding="utf-8")

    assert [entry.name for entry in bot.list_entries()] == ["BOTNOTE"]
    assert [entry.name for entry in super_agent.list_entries()] == ["SANOTE"]
    assert "SANOTE" not in bot.render_index()
    assert "BOTNOTE" not in super_agent.render_index()
