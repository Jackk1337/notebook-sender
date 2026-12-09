# Chrome Web Store listing: copy and paste

Everything the Developer Dashboard asks for, in the order its tabs ask for it.

---

## Package

Upload `.output/notebook-sender-<version>-chrome.zip`, built with `npm run zip`.

---

## Store listing tab

**Name** (taken from the package): Notebook Sender

**Summary** (from the package, 132 characters max):
> Send Gmail, Docs, Slides, Sheets, Drive files and web pages to Gemini Notebook. Not affiliated with Google.

**Category:** Productivity → Workflow & Planning

**Language:** English

**Description:**

```
Works with Gemini Notebook (formerly NotebookLM). Send what you're reading in Google Workspace, or anywhere on the web, to a notebook in Gemini Notebook in one click.

WHERE IT WORKS
• Gmail: a button in the open email's toolbar. Send just that message, or the whole thread with every reply.
• Google Docs, Slides and Sheets: a button next to Share adds the file as a linked Google Drive source, so Gemini Notebook can keep it in sync.
• Google Drive: select Docs, Slides, Sheets or PDFs and send them together.
• Any web page or YouTube video: click the toolbar icon. Sends the link, or the page text when a site needs you to be signed in.
• Selected text: right-click → Send selection to Gemini Notebook.
• Google Chat: coming soon. Send a single message, or a whole thread, from a message's ⋮ menu.

PICK A NOTEBOOK
Search your notebooks, see the ones you used recently first, or create a new notebook on the spot. You'll see a confirmation when it's added.

PRIVATE BY DESIGN
• Content goes straight from your browser to your own Gemini Notebook, using your existing Google sign-in.
• No servers in between, no analytics, no tracking, no ads.
• Nothing is read until you click.
• Works with multiple signed-in Google accounts.

OPEN SOURCE
https://github.com/Jackk1337/notebook-sender

Notebook Sender is an independent project, not affiliated with or endorsed by Google. Gemini Notebook, Gmail, Google Docs, Google Sheets, Google Slides, Google Chat and Google Drive are trademarks of Google LLC.
```

**Store icon:** `public/icon/128.png`

**Screenshots** (1280×800, in this order):
1. `store/images/1-docs.png`
2. `store/images/2-email.png`
3. `store/images/3-web.png`
4. `store/images/4-done.png`

**Small promo tile** (440×280): `store/images/promo-tile-440x280.png`

**Official URL:** none (it needs a verified domain, so leave it empty)

**Homepage URL:** https://jackk1337.github.io/notebook-sender/

**Support URL:** https://github.com/Jackk1337/notebook-sender/issues

---

## Privacy practices tab

**Single purpose description:**
```
Notebook Sender sends content the user is viewing (an email, document, chat message, Drive file, web page or selected text) to a notebook the user chooses in their own Gemini Notebook.
```

**Permission justifications:**

| Permission | Justification |
|---|---|
| `storage` | Remembers the user's recently used notebooks, a cached list of notebook names so the picker opens instantly, and the user's Google account setting. Stored locally only. |
| `activeTab` | When the user clicks the toolbar icon, reads the current tab's address (and, if needed, its text) so that page can be sent to Gemini Notebook. No access to tabs the user hasn't chosen. |
| `scripting` | Used together with activeTab: when the user asks to send a page's text, injects a script into that one tab to extract its readable text. Never runs automatically. |
| `contextMenus` | Adds the "Send selection to Gemini Notebook" item to the right-click menu for selected text. |
| `declarativeNetRequestWithHostAccess` | Sets the Origin and Referer headers on the extension's own requests to Gemini Notebook (notebook.google.com) so Gemini Notebook accepts them. Applies only to requests made by the extension's background worker, not to any page the user visits. |
| Host permission: `notebook.google.com`, `notebooklm.google.com` | Lists the user's notebooks, creates notebooks and adds sources, using the user's signed-in Gemini Notebook session. Gemini Notebook moved from notebooklm.google.com to notebook.google.com; both are listed so the extension keeps working. |
| Host permission: `mail.google.com` | Shows the "Send to Gemini Notebook" button in Gmail and reads the open email or thread when the user clicks it. |
| Host permission: `docs.google.com` | Shows the button in Google Docs, Slides and Sheets and reads the file's ID and title (or exports its text if it can't be added as a Drive source) when the user clicks it. |
| Host permission: `drive.google.com` | Shows the button in Google Drive when files are selected, and reads the selected files' IDs, names and types. |
| Host permission: `chat.google.com` | Google Chat support (early preview, listed as coming soon): adds "Send to Gemini Notebook" to a message's menu and reads that message or its thread only when the user chooses it. |

**Are you using remote code?** No, I am not using remote code.

**Data usage:** tick these:
- ☑ **Personal communications** (emails and chat messages the user chooses to send)
- ☑ **Website content** (text, links and documents the user chooses to send)

Leave everything else unticked: personally identifiable information, health, financial, authentication, location, web history and user activity.

**Certify all three:**
- ☑ I do not sell or transfer user data to third parties, outside of the approved use cases
- ☑ I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- ☑ I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://jackk1337.github.io/notebook-sender/privacy.html

---

## Distribution tab

- **Payments:** Free
- **Visibility:** **Unlisted** for the first release (anyone with the link can install it). Switch to Public once it has been tried for a while.
- **Regions:** All regions

---

## Notes for the reviewer (the "Test instructions" box, if asked)

```
No account or setup is needed beyond a Google account signed in to Gemini Notebook (notebook.google.com).
1. Open any Google Doc → click the blue Notebook Sender button left of "Share" → pick or create a notebook.
2. Open any email in Gmail → click the button at the end of the toolbar → choose "This message" or "Whole thread".
3. On any web page, click the extension's toolbar icon → pick a notebook.
The extension only reads content when the user clicks; everything goes directly to the user's own Gemini Notebook.
```
