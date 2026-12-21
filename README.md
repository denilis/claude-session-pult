# Session Pult for Claude Code

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Claude Code mod](https://img.shields.io/badge/Claude%20Code-mod-d97757.svg)](https://code.claude.com/docs/en/plugins/mods)

[Русская версия](README.ru.md)

A control panel that sits next to your Claude chat. It shows how much of your 5-hour and weekly limits you have used, how full this session's context is, and which of your sessions are running, which are waiting for you, and which are about to lose their prompt cache.

I built it for myself once I had more than five sessions running in parallel and my limit kept running out before the reset. "Pult" is Russian for a control panel.

![Session Pult in the Claude desktop app: wide layout, Gold theme](docs/panel-wide-gold.png)

## Install

Open Claude Code in a terminal and run:

```
/plugin install session-pult --marketplace denilis/claude-session-pult
```

Answer `y` when asked about the new marketplace, then choose **Install for you** (user scope), so the panel also shows up in the Claude desktop app. Start a new session and the panel appears on the right. If it doesn't, type `/pult`.

The panel follows your system language: Russian on a Russian system, English everywhere else. Press **RU** or **EN** in the top row to choose for yourself; that choice is saved for all sessions. Compact and the prompt buttons send their instructions in the panel language, and the compaction summary is written in it.

## Requirements

- Claude Code 2.1.287 or later in the terminal, or the Claude desktop app (Code tab), where mods work from 2.1.286.
- A Claude subscription. The panel is built around its 5-hour and weekly limits and its one-hour prompt cache; with an API key the cache usually lives 5 minutes.
- Python 3 for the session list, the charts and the speed test. Without it, the limit rings and the buttons still work.
- Windows. On macOS the panel runs too, but notifications stay inside Claude and session rows don't open on click.

## What's on the panel

The top row has buttons for the theme (Ivory, Gold, Violet), the language (RU, EN) and the block layout. All three are remembered across sessions.

You can rearrange the blocks. Press the four-squares icon in the top right corner: each block gets up and down arrows, a collapse button and a close button. A collapsed block stays as a strip with its name; click it to expand. Closed blocks come back through buttons at the bottom of the panel, next to Reset and Done. The app doesn't support drag and drop, so it's arrows only.

Three rings show the 5-hour limit, the weekly limit and this session's context. The limit figures come from the latest model reply in any of your sessions, so a session that has been idle for hours doesn't show stale numbers. Below the rings:

- **Compact** shrinks the context into a summary that keeps the goal, the decisions and the file paths.
- **Status, Skills, Check** are one-click prompts to Claude: what has been done, which skills, agents and MCP servers fit the current task (Claude shows a list and enables the chosen ones only after you agree), a check of the result before you send it anywhere.

Next to the buttons, a small gauge shows your download speed. One measurement serves all sessions: it runs every 30 minutes and when you press Refresh, and uses up to 12 MB.

`/new-sheet` gives you a clean slate: Claude writes the project memory to `PROJECT_MEMORY.md`, the context is cleared, then Claude reads the memory back and tells you in one line where you left off.

Further down: forecasts of when the 5-hour and weekly limits will run out, today's sessions, projects with their cost and skills, usage by hour and each model's share.

## Wide panel

The layout follows the panel's width. A narrow panel shows one column. At about 600 px the blocks move into two columns, at about 950 px into three. The limit rings with the speed gauge and the four buttons span the full width; the other blocks keep your order, each going into the shorter column. Font and rings stay the same size, and changing only the panel height doesn't change the layout. Columns work in the Claude desktop app for Windows and macOS; in the terminal and VS Code the panel stays a single column.

## Plans without a 5-hour limit

On the Ultra plan, Anthropic removes the 5-hour limit once it has verified the account, and only the weekly limit remains. The panel notices when the app stops reporting a 5-hour limit and adapts:

- The first ring, **Today**, shows how much of the week you have used since midnight, with your budget for the day below it. The budget is what's left of the week, split evenly across the days until the reset: with 45% left and a day and a half to go, today's budget is 30%. If you go over it, the ring turns to the alarm color.
- The 5-hour block is hidden. It stays in the block layout with a note saying why, and comes back if the limit does.
- Usage by hour, session shares and the cost of a cold cache are shown as a percentage of the week. The panel works out how many units 1% of the week is worth from the last 24 hours of usage; on my plan it comes to about 5.5 million.

Plans with a 5-hour limit look the same as before.

## Session rows

Click a session row to open it in the Claude app (that's what the Enter badge on the right means). This works for sessions started in the app; terminal sessions show their status instead. You reply in the chat itself.

The row color shows the status. The colors below are for the default Gold theme; Ivory and Violet use their own palette.

- **Red**: needs you. It asked a question, hit a limit, or its cache is about to go cold
- **Yellow**: waiting
- **Green**: running
- **Gray**: stopped

A session that waits for you shows what it is waiting for. Sessions with a context over 100K tokens whose cache goes cold in less than 15 minutes move to the top, with the cost of being late shown as a percentage of your limit. After the context, each row shows what the whole session has cost in dollars, from its first message and including its subagents; hover to see the day it started.

<p>
  <img src="docs/panel-sessions-violet.png" alt="Session list in the Violet theme" width="300">
  <img src="docs/panel-layout-ivory.png" alt="Rearranging blocks in the Ivory theme" width="300">
</p>

Left: the session list in the Violet theme. Right: rearranging blocks in the Ivory theme. Session titles are blurred.

## Projects and cost

The Projects block shows what each project has cost and which skills it used. A project is the folder a session was started in. Sessions in worktrees (`.claude/worktrees`) count toward the repository folder, and links to a folder (junctions, symlinks) count toward the real folder.

- The All time, 30 days and Today buttons switch the period. The choice is shared by all sessions.
- The header shows the period's total: money, number of projects, tokens and the first day of the history.
- A project row shows the folder name, the money, a bar relative to the most expensive project, tokens and sessions. Click a row to expand it: the skills used in this project with their call counts, money by model, the last three sessions with their cost, and the folder path. Above the skills the panel says how many of all the skills called in the period this project used and how many calls there were, for example "11 of 75 | 51 calls". Click again to collapse.
- The six most expensive projects are listed. The "N projects more | show all" button below them lists the rest, and any of them expands the same way. "Collapse the list" goes back to six. Past 156 projects, the rest are summed up in one line.

The money is notional: tokens are priced at Anthropic's API list prices (input, cache writes and reads, output, per model). Nobody pays that on a subscription, but it shows which project ate what. As a check, over two weeks the panel came within 1% of ccusage, and for a single session it matched to the cent the total Claude Code writes to its own log.

The panel counts only the logs on this computer. The first count of the whole history runs in 25-second chunks, one per refresh; while it runs, the block header says "counting history" with a percentage. For 12 GB of logs that takes three refreshes, after which each refresh takes about a second. The totals live in a separate file, so they survive Claude Code deleting old logs.

## What it does on its own

- **Warns before the cache goes cold.** On a Claude subscription the prompt cache lives for an hour: after an hour of silence, the next reply re-reads the whole context at full price. If the context is over 100K tokens, a bar with a Compact button appears above the prompt fifteen minutes before that.
- **Moves agents to Sonnet.** When the main session runs on Opus, built-in subagents and your own agents in `~/.claude/agents` that don't set a model run on Sonnet instead.
- **Notifies you** when a limit passes 80% and when the forecast says it will run out before the reset.
- **Tells you when another session finishes a reply** and is waiting for you while you are busy in Claude. Click the notification to open it. When the window is minimized, the app shows the notification itself.

## Data and privacy

Everything is computed on your computer: the panel reads session logs in `~/.claude/projects` and the app's session files, and sends nothing anywhere. The only network access is the speed test, which downloads a test file from Cloudflare. It runs Python (session list, charts, speed test), PowerShell (Windows notifications and the system language), rundll32 (opening sessions) and, on macOS, `defaults` (the system language). It keeps a small cache in `~/.claude/cache/session-pult.json` and the per-project cost and skill ledger in `~/.claude/cache/session-pult-ledger.sqlite` (about 20 MB for 12 GB of logs). Delete the ledger and the panel rebuilds it from the logs still on disk.

The panel spends tokens only when you ask it to: the Compact, Status, Skills and Check buttons and `/new-sheet`.

## Session Pult and claude-monitor

[Claude Code Usage Monitor](https://github.com/Maciek-roboblog/Claude-Code-Usage-Monitor) (`claude-monitor`) is a popular terminal tool for tracking usage. The two solve different problems (compared with claude-monitor 4.0.0):

- Session Pult is a panel next to the chat, made for the Claude desktop app. claude-monitor is a terminal app you run in a separate window, on Windows, macOS and Linux.
- Session Pult shows the 5-hour and weekly limits as the app reports them. By default claude-monitor estimates limits from your own history; official figures need its statusline hook or an opt-in API call.
- Session Pult tracks live sessions (running, waiting, needs you) and warns before the prompt cache goes cold. claude-monitor has what the panel doesn't: cost in dollars, burn rate in tokens and dollars per minute, daily and monthly reports, JSON and CSV export.

If you live in the terminal and want cost reports, claude-monitor is the better fit. If you run several sessions in the Claude app, try the panel. The two can run side by side.

## Uninstall

```
/plugin uninstall session-pult
```

## Feedback

Bugs and ideas are welcome in [Issues](https://github.com/denilis/claude-session-pult/issues). If the panel is useful to you, a star helps other people find it.

## License

[MIT](LICENSE)
