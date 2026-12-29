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

1. Enter your name and **Reply email**. Use an inbox you control.
2. Choose **For her** or **For him** to set the nickname question. **Message** changes the confession. **Puzzles** accepts calculations with +, −, ×, ÷, decimals and parentheses. The editor checks that all three results are exactly 5, 2 and 0 in order.
3. Choose **Theme** to pick Bunny, Bear, Love mail, Daisy or **My photo**. Set an accent color and a gingham, dotted or plain background. Saving a theme makes it independent of the wording.
4. Try **Preview**. Each choice has a different ending. **Try another answer** takes you directly back to the question. Preview never sends email or uploads your picture. Return to the editor and choose **Create link**.
5. Choose **Copy link** or **Share link** in the dialog. Keep it in a private conversation. Link creation works independently of the email service. If you chose a photo, wait for its upload to finish.
6. For automatic replies, select **Send setup email** beneath your link once per address and site. Open the [FormSubmit](https://formsubmit.co/help) email and choose **Activate Form**. Check spam if needed. If you receive a test message instead, the address is already active. The downloaded editor offers **Set up online** first. You can use the same link even if setup fails.

The recipient solves each puzzle in order, retrying until correct. They can choose **Yes**, **No**, or **I need time**, edit the optional note, then select **Send answer**. That action submits their selected answer, text and a separate encouraging message from Dear You to the sender through [FormSubmit’s email API](https://formsubmit.co/ajax-documentation). An accepted request does not guarantee inbox delivery.

If the service is unavailable, needs activation or cannot confirm submission, **Open email app** prepares a draft with the destination, subject, selected answer and current message. Review it and press **Send** in your email app. Sending this way reveals your own email address to the sender. If there is no default mail app, choose **Copy reply** and paste it into chat. You can also retry automatic delivery. A timeout may mean the first request went through, so a second send could create a duplicate.

## Photo themes

Open **Theme → My photo → Choose a photo**. Drag the preview to position the picture or focus it and use the arrow keys. Adjust zoom and pick **Frame**, **Background** or **Both**. Save the theme and preview the whole page. **Replace** lets you choose another image. **Remove** returns to illustrations. Use a photo you have permission to share.

The browser needs to be able to decode the file. If it can’t read a camera format, use a JPG, PNG or WebP. A resized JPEG is made locally without the original filename or camera metadata. The recipient gets this complete image, including parts outside the displayed crop. Crop sensitive content out of the original before choosing it.

- **Save HTML** embeds the photo directly without uploading it.
- **Create link** uploads an encrypted image to the app’s Cloudflare R2 storage. The key and display settings travel in the URL fragment. Anyone with the link can see the photo. A local browser transferring a photo draft to online email setup also uploads an encrypted copy.
- **Delete uploaded photo** is available in the link dialog while the current upload receipt is in memory. Deleting takes that picture out of all links using this upload. Existing downloads, screenshots and the text in the link are unaffected. Closing or reloading the editor loses the deletion receipt. Pictures do not automatically expire.

## Offline alternative

Open [dist/index.html](dist/index.html) in a browser, downloading it first if you’re on GitHub. **Save HTML** creates a self-contained `A-note-for-you.html` without the reply address or editor. Send that file as an attachment. The recipient can use their device’s share sheet or copy the reply into chat. Some chat previews block interactive HTML, so save the attachment and open it in a browser.

## Privacy and limitations

- The editor is public. Shared links contain the whole note and reply email encoded in the URL fragment. Anyone with the link can read and forward them, including someone with access to the chat or browser history. Links do not expire and can’t be revoked. The puzzles are for fun.
- The app has no database or inbox. FormSubmit handles email confirmation. Creating a link never sends an email. Reloading the editor clears unsaved changes.
- Email setup sends a test request to FormSubmit. Sending an answer shares the destination, chosen answer and optional text with FormSubmit. The photo, confession and puzzles are excluded. The [provider’s FAQ](https://formsubmit.co/help) states a 30-day retention period for submissions.
- Web editors generate links for their own origin. Downloaded copies default to the live editor at `confess520.vercel.app` for link creation. Activate your reply email on the site you actually use.

## Source

| Path | Contents |
| --- | --- |
| `src/shell.html` | Page layout and controls |
| `src/editor.js` | Sender form, preview, message editor and HTML export |
| `src/customize.js`, `src/puzzles.js` | Theme controls, math editor and exact expression validation |
| `src/links.js`, `src/delivery.js` | Link creation, validation, email activation and reply submission |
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
