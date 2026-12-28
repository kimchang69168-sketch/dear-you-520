# Dear You

[Open the sender editor](https://dear-you-little-post.h-shnde-2790.chatgpt.site/) to make a personalized love note. Three math problems reveal **5, 2, 0**. The recipient picks a nickname, opens the confession, and answers **Will you be mine?**

## Share a link with email replies

1. Enter your name and **Reply email**. Use an inbox you control.
2. Choose **For her** or **For him** to set the nickname question. **Message** changes the confession. **Puzzles** accepts calculations with +, −, ×, ÷, decimals and parentheses. The editor checks that all three results are exactly 5, 2 and 0 in order.
3. Choose **Theme** to pick Bunny, Bear, Love mail, Daisy or **My photo**. Set an accent color and a gingham, dotted or plain background. Saving a theme makes it independent of the wording.
4. Try **Preview**. Each choice has a different ending. **Try another answer** takes you directly back to the question. Preview never sends email or uploads your picture. Return to the editor and choose **Create link**.
5. For a new address, select **Send activation email**. Follow the confirmation from [FormSubmit](https://formsubmit.co/help), check spam if needed, then return to the same tab and choose **I’ve activated it**. Already activated on this site? You can skip the setup email.
6. Copy or share the link in a private conversation. To repeat setup, click **Email setup** in the link dialog.

The recipient solves each puzzle in order, retrying until correct. They can choose **Yes**, **No**, or **I need time**, edit the optional note, then select **Send answer**. That action submits their selected answer, text and a separate encouraging message from Dear You to the sender through [FormSubmit’s email API](https://formsubmit.co/ajax-documentation). If the service cannot confirm submission, they can retry or copy the reply to chat. An accepted request does not guarantee inbox delivery.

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
- The app has no database or inbox. It stores a fingerprint of the last address marked activated on this browser. This is a convenience, not proof of delivery or ownership. FormSubmit handles confirmation. Reloading the editor clears unsaved changes.
- Email setup sends a test request to FormSubmit. Sending an answer shares the destination, chosen answer and optional text with FormSubmit. The photo, confession and puzzles are excluded. The [provider’s FAQ](https://formsubmit.co/help) states a 30-day retention period for submissions.
- The link target is set in `src/delivery.js`. If you host a copy on a new domain, change that URL, rebuild and activate email from the new site.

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

## Development

Use Node.js 18 or newer to rebuild after editing the source. There are no runtime dependencies or install steps for the app.

```sh
node build.mjs
node scripts/validate-artifact.mjs
node tests/preview.mjs
```

The optional browser tests use Python 3.10+, Playwright and an installed copy of Google Chrome. Set `BROWSER_CHANNEL=msedge` to use Microsoft Edge instead. Tests simulate the clipboard, share sheet and email service. They do not send any emails.

```sh
python -m pip install playwright
python tests/test_notes.py
```

The local preview uses an in-memory bucket on localhost. The hosted build uses the Worker in `dist/server/index.js` and the R2 binding declared in `.openai/hosting.json`. Keep test downloads and personal notes outside this repository.
