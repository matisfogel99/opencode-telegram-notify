# opencode-telegram-notify

Telegram notification plugin for [OpenCode](https://opencode.ai). Sends you a Telegram message when:

- A task finishes (session goes idle)
- OpenCode needs your input (question asked)
- OpenCode needs your permission (e.g. to run a command)

## Setup

### 1. Create a Telegram bot

1. Message [@BotFather](https://t.me/BotFather) on Telegram
2. Send `/newbot` and follow the prompts
3. Copy the bot token (looks like `123456789:AAExampleTokenHere`)

### 2. Get your chat ID

1. Open a chat with your new bot and send it any message
2. Open this URL in your browser, replacing `YOUR_BOT_TOKEN`:
   ```
   https://api.telegram.org/botYOUR_BOT_TOKEN/getUpdates
   ```
3. Look for `"chat": { "id": 123456789 }` in the response
4. Copy that `id` number

### 3. Install the plugin

Add this to `~/.config/opencode/opencode.json`:

```json
{
  "plugin": [
    "file:///absolute/path/to/opencode-telegram-notify",
    {
      "botTokenEnv": "OPENCODE_TELEGRAM_BOT_TOKEN",
      "chatIdEnv": "OPENCODE_TELEGRAM_CHAT_ID"
    }
  ]
}
```

Or if you prefer hardcoded values (not recommended for shared configs):

```json
{
  "plugin": [
    [
      "file:///absolute/path/to/opencode-telegram-notify",
      {
        "botToken": "YOUR_BOT_TOKEN",
        "chatId": "YOUR_CHAT_ID"
      }
    ]
  ]
}
```

### 4. Set environment variables

```bash
export OPENCODE_TELEGRAM_BOT_TOKEN='your_bot_token_here'
export OPENCODE_TELEGRAM_CHAT_ID='your_chat_id_here'
```

Add these to your shell profile (`~/.bashrc`, `~/.zshrc`, etc.) so they persist.

### 5. Restart OpenCode

Fully close and reopen OpenCode for the plugin to load.

## Configuration options

| Option | Type | Default | Description |
|---|---|---|---|
| `botToken` | string | - | Telegram bot token (overrides env var) |
| `botTokenEnv` | string | `OPENCODE_TELEGRAM_BOT_TOKEN` | Environment variable name for the bot token |
| `chatId` | string or number | - | Your Telegram chat ID (overrides env var) |
| `chatIdEnv` | string | `OPENCODE_TELEGRAM_CHAT_ID` | Environment variable name for the chat ID |

Token resolution order: environment variable > `botToken` option.

Chat ID resolution order: environment variable > `chatId` option.

## Notification examples

**Task finished:**
```
OpenCode finished this task
List the files in the current directory and tell me when you're done.
```

**Input needed:**
```
OpenCode needs your input
Which config file should I create?
```

**Permission needed:**
```
OpenCode needs permission
bash
Target /some/file/path
```

## Deduplication

The plugin suppresses duplicate notifications within a 15-second window per event. This prevents repeated Telegram messages for the same question, permission request, or idle transition.

## License

MIT