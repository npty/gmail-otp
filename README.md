# gmail-otp

Copy the latest OTP from Gmail to your clipboard.

```sh
npm i -g gmail-otp
otp            # newest OTP from the last 5 min
otp 10 acme    # last 10 min, sender contains "acme"
```

## Features

- Latest OTP in the window, copied to the clipboard
- Optional sender filter
- Read-only Gmail access, no dependencies

## Setup (once)

1. In Google Cloud: enable the Gmail API, create a **Desktop app** OAuth client.
2. Save it:
   ```sh
   export OTP_CLIENT_ID=... OTP_CLIENT_SECRET=...   # or ~/.config/otp/config.json: {"client_id","client_secret"}
   otp --auth
   ```

Needs Node 18+. Clipboard: `pbcopy`, `clip`, `wl-copy`, `xclip` or `xsel`.

## License

MIT
