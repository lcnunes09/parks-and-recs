# The team

One agent per role, shared across all of the owner's projects.

- `roster.yaml` lists every agent, what kind it is, its scope and what needs the owner's sign-off.
  Each agent has a `name` (its personal name, such as Leo) and a `title` (its job, such as Builder). The office
  calls agents by name and shows the job in small grey print beside it. Change a name there any time: one
  line, at most 40 characters, no `<` or `>`. An agent without a `name` shows its title instead.
- `agents/<role>.md` is each agent's base definition, in Claude Code subagent format.
- `projects/<project>/<role>.md` is an optional add-on with instructions for one project only.

## Using the agents in any project

Claude Code reads subagents from `~/.claude/agents/`, so linking the base definitions there makes the
team available in every repository:

```bash
mkdir -p ~/.claude/agents
ln -sf "$(pwd)/team/agents/"*.md ~/.claude/agents/
```

Later, the office edits these files from the 3D profile editor (with a diff and a git commit),
and attaches the right project add-on automatically when a session starts.
