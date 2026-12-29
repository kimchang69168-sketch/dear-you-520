# Dear You

[**Open Dear You 💌**](https://confess520.vercel.app/) · [Download the offline app](https://github.com/kimchang69168-sketch/dear-you-520/releases/latest/download/Dear-You.html) · [Download source](https://github.com/kimchang69168-sketch/dear-you-520/archive/refs/heads/main.zip)

Make a personalized love note. Three math problems reveal **5, 2, 0**. The recipient gets a hint about the numbers, picks a nickname, opens the confession, and answers **Will you be mine?** Once they choose an answer, the reply page explains [why 520 means “I love you” in Mandarin](https://www.mandarinblueprint.com/blog/love-in-chinese/). The explanation stays separate from their message.

To share the blank editor, use the paper plane in the header or send **https://confess520.vercel.app/**. Use **Create link** for a personal note. Keep everything after the `#` when sending that link.

## Run it yourself

Download `Dear-You.html` above and open it in a browser. Alternatively, download the source ZIP, extract it, and open `dist/index.html` directly. Both work without installing anything.

For a local server, install Node.js 20+ and run these commands in a terminal.

```sh
git clone https://github.com/kimchang69168-sketch/dear-you-520.git
cd dear-you-520
npm start
```

Open [the local editor](http://127.0.0.1:5317/). Local links work on your device. Local photo storage lasts until the server stops. To send a note to someone else, use the online editor or **Save HTML**.

## Share a link with email replies

1. Enter your name and choose **Connect inbox**. [Get a free SilentForms key](https://silentforms.com/get-access-key) with your email, open the confirmation link in your inbox and paste the public form key into Dear You. Choose **Send test & connect**. Check your inbox for the test before sharing. Leave **Remember on this device** checked on your own device to skip setup next time.
2. Choose **For her** or **For him** to set the nickname question. **Message** changes the confession. **Puzzles** accepts calculations with +, −, ×, ÷, decimals and parentheses. The editor checks that all three results are exactly 5, 2 and 0 in order.
3. Choose **Theme** to pick Bunny, Bear, Love mail, Daisy or **My photo**. Set an accent color and a gingham, dotted or plain background. Saving a theme makes it independent of the wording.
4. Try **Preview**. Each choice has a different ending. **Try another answer** takes you directly back to the question. Preview never sends email or uploads your picture. Return to the editor and choose **Create link**.
5. Choose **Copy link** or **Share link** in the dialog. Keep it in a private conversation. Once connected, you can create as many links as you like without another test email. If you chose a photo, wait for its upload to finish.

The recipient solves the puzzles, chooses **Yes**, **No**, or **I need time**, edits the optional message and taps **Send answer**. The app submits their answer, message and a separate encouraging note to [SilentForms](https://silentforms.com/docs) for email delivery. They stay in the app and need no email account.

If a test or reply is missing, check your email spam folder and the form’s submissions and Spam view in [SilentForms](https://silentforms.com/docs/troubleshooting). A successful submission does not guarantee inbox placement. Use the default form settings. If you enable domain restrictions, allow the site that hosts the shared note. This app does not provide a CAPTCHA widget.

If an automatic send fails, the recipient can retry in the app or copy their message into chat. A timeout can lead to duplicate replies if the first request actually went through. If you add an optional **Backup email** while connecting, the recipient can also choose to use their email app after a failure. This reveals your backup address to anyone with the link and their own address to you if they send.

Links made before version 1.1 still open and support manual replies. To get automatic delivery for those notes, connect your inbox and send a newly created link. An older link has no SilentForms key.

## Photo themes

Open **Theme → My photo → Choose a photo**. Drag the preview to position the picture or focus it and use the arrow keys. Adjust zoom and pick **Frame**, **Background** or **Both**. Save the theme and preview the whole page. **Replace** lets you choose another image. **Remove** returns to illustrations. Use a photo you have permission to share.

The browser needs to be able to decode the file. If it can’t read a camera format, use a JPG, PNG or WebP. A resized JPEG is made locally without the original filename or camera metadata. The recipient gets this complete image, including parts outside the displayed crop. Crop sensitive content out of the original before choosing it.

- **Save HTML** embeds the photo directly without uploading it.
- **Create link** uploads an encrypted image to the app’s Cloudflare R2 storage. The photo key and display settings travel in the URL fragment. Anyone with the link can see the photo.
- **Delete uploaded photo** is available in the link dialog while the current upload receipt is in memory. Deleting takes that picture out of all links using this upload. Existing downloads, screenshots and the text in the link are unaffected. Closing or reloading the editor loses the deletion receipt. Pictures do not automatically expire.

## Offline alternative

Open [dist/index.html](dist/index.html) in a browser, downloading it first if you’re on GitHub. **Save HTML** creates a self-contained `A-note-for-you.html` without the reply address or editor. Send that file as an attachment. The recipient can use their device’s share sheet or copy the reply into chat. Some chat previews block interactive HTML, so save the attachment and open it in a browser.

## Privacy and limitations

- Anyone with the note link can read and forward it. The fragment includes the note, public form key and any optional backup address. The form key lets someone submit replies. It does not grant access to your dashboard. Never paste an API token, password or login link into the editor.
- With **Remember on this device**, this browser stores the key and any backup address locally. Choose **Manage → Forget this inbox** to remove them here. Existing links keep their original destination. You can disable the form in SilentForms to stop new submissions. Links and downloaded copies remain readable.
- The connection test sends a generic message to your form. A reply sends the chosen answer, optional text and a supportive message. The photo, puzzles and confession are excluded. [SilentForms stores submissions](https://silentforms.com/privacy) and metadata such as IP address in its service until the form owner deletes them. The recipient sees a disclosure before sending.
- Web editors generate links for their own origin. Downloaded editors default to `confess520.vercel.app` for link creation. **Save HTML** leaves out the form key and backup address.

## Source

| Path | Contents |
| --- | --- |
| `src/shell.html` | Page layout and controls |
| `src/editor.js` | Sender form, preview, message editor and HTML export |
| `src/customize.js`, `src/puzzles.js` | Theme controls, math editor and exact expression validation |
| `src/inbox.js`, `src/links.js`, `src/delivery.js` | Inbox setup, link creation, validation and reply submission |
| `src/photos.js`, `src/photos.css` | Photo chooser, crop controls and layout |
| `src/photo-storage.js`, `worker/index.js` | Browser encryption, upload, retrieval and deletion |
| `src/note.js` | Quiz, nickname, confession and reply flow |
| `src/style.css` | Responsive layout, themes and motion preferences |
| `src/art.svg`, `src/icons.svg` | Stationery artwork and controls |
| `assets/` | WebP mascots, local fonts and their licenses |
| [docs/artwork](docs/artwork/README.md) | Original mascot PNGs and image prompts |
| `tests/test_notes.py` | Browser tests for downloads, links, themes and email requests |
| `dist/index.html` | Ready-to-use app, generated by `build.mjs` |

## Deploy a fork

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fkimchang69168-sketch%2Fdear-you-520)

Vercel reads `vercel.json`, builds the static editor with `node build.mjs --vercel`, and publishes only `public/`. Its two photo routes currently use the original Dear You photo service. To operate independently, deploy `dist/server/index.js` on a Cloudflare Worker with an R2 bucket bound as `BUCKET`, point the two rewrites at your Worker, and update the offline fallback and social image URLs in `src/delivery.js` and `src/shell.html`. Use your own hosting project ID when deploying via Sites.

## Development

There are no package dependencies. The following commands also work without npm.

```sh
node build.mjs
node scripts/validate-artifact.mjs
node tests/preview.mjs
```

The optional browser tests use Python 3.10+, Playwright and an installed copy of Google Chrome. Set `BROWSER_CHANNEL=msedge` to use Microsoft Edge instead. Tests simulate the clipboard, share sheet and email service. They inspect the backup email draft without launching a mail client or sending any emails.

```sh
python -m pip install playwright
python tests/test_notes.py
```

The local preview uses an in-memory bucket on localhost. The hosted build uses the Worker in `dist/server/index.js` and the R2 binding declared in `.openai/hosting.json`. Keep test downloads and personal notes outside this repository.
