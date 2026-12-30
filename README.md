# Habla / Sprich

What it does:
Read Spanish and German conversation reviews from Markdown files on your computer. Habla matches phrases to your tutor’s numbered corrections. It does not generate corrections, change the reports, or send their content to an external service.

**Background/Usage:**
I am currently at about a high B2 (sometimes dipping into low C1) in Spanish and around A1-A2 in German. For each language, I have a project in ChatGPT with a specific instructions set that tells it about my level and how to speak with me; most importantly, it explains how to output the conversation: in markdown formatting with the raw transcript, corrections, and grammar/vocabulary suggestions to improve. 

To use it, I have a conversation with ChatGPT in the respective project, depending on the language that I am seeking to practice, and then when I am done, there is a certain word I type into the thread to inform the LLM to produce a conversation report in the expected format. I save the markdown file in the expected location, and when I open this site, I am able to see the information formatted much more nicely. The files live as markdown files on my machine, and this site just reads from them. 

## Open your reports

**Single file.** Open `dist/Habla.html` in a modern browser. Choose **Abrir carpeta** and select `Documents/personal_vault/languages/ai_speaking` or its parent `languages`. If there are Markdown files in an `ai_speaking` subfolder, the folder picker prioritizes those. You can also use **Sesiones → Abrir archivos** to select one or more reports. A browser may describe folder selection as an upload. The reader processes these files in your browser. You will need to select the folder again after reloading the standalone page.

**Automatic local loading.** Install Node.js 18.11 or newer and put the project folder in `~/Desktop/Projects`. No packages need installing. Run

```sh
cd ~/Desktop/Projects/ai_speech_review
npm start
```

Open <http://127.0.0.1:3000> in your browser. The local server listens only on the loopback interface and reads Markdown files from `~/Documents/personal_vault/languages/ai_speaking` and its subfolders. Give your terminal access to Documents if prompted by your operating system. Use Ctrl+C to stop the server. For a different reports directory or port, run, for example,

```sh
SPEECH_REPORTS_DIR="$HOME/Documents/Spanish reports" PORT=3100 npm start
```

**Sesiones** lets you search by topic, filename or date. Files are sorted by filename in descending order so ISO dates appear newest first. Use the circular arrow in **Sesiones** to rescan after adding reports. If your browser provides a one-time file selection instead of a directory handle, use **Abrir carpeta** again. Each language has two fictional examples, marked **Ejemplo** or **Example**, until you load your own sessions for that language.

## Switch languages

Select **Español** or **Deutsch** in the header. The German view uses a soft red theme, English controls and explanations, and German conversation text. Select **Translations** (the globe on smaller screens) to hide or reveal the English lines under the tutor’s German. The browser remembers your language and translation preferences when local storage is enabled.

You can keep both languages in the same folder. Habla uses the report headings to identify the language, so you can also use `ai_speaking/spanish` and `ai_speaking/german` for reports with identical filenames. The session list and bookmarks are separate for each language. **Sessions** and **Open folder** work like **Sesiones** and **Abrir carpeta**.

## Read and practice

- Select a highlighted phrase for the original wording, alternative and explanation. Use the arrows to move through the current filter. Select a category again to clear the filter.
- Use **Aa** to change text size or hide highlights. Use **Correcciones** for a full list and **Ver en la transcripción** to jump back.
- The bookmark icon saves a reference by filename, date and correction number in this browser. **Guardados** shows saved items from currently loaded sessions. Browser storage must be enabled for these references and text size to persist.
- Open **Valoración** for feedback or **Práctica** for grammar, vocabulary and speaking prompts. Practice checkboxes reset when you leave the tab.

## Report format

Use UTF-8 `.md` or `.markdown` files with one session per file. See `examples.js` for complete examples in both languages. The reader accepts optional Markdown fences and continued sections in the same file.

**Spanish.** The report title is `# Sesión de español: 2026-12-28, Tema`. Use the headings `## Resumen`, `## Transcripción`, `## Correcciones`, `## Valoración general` and `## Para practicar`. Start each turn on a new line with `**Yo:**` or `**Tutor:**`. Mark phrases like `**hemos ido**[1]`. Use the five correction columns in order — number, original, type (❌, 🌎, 💬, ❓), alternative, explanation. Counts come from the table. An unmatched reference remains visible as text.

**German.** Use `# German session: 2026-12-28, Ein Wochenende in Berlin` and the headings `## Summary`, `## Transcript`, `## Corrections`, `## Overall feedback` and `## Focus areas`. Include `Topic` and `Estimated level (CEFR)` in the summary. Label turns with `**Me:**` and `**Tutor:**`. Put each tutor translation in italics on the next line. Add a numbered reference after each highlighted phrase, such as `**a slice of cake**[4]`. Use five table columns in order — number, what I said, type (❌, 💬, 🇬🇧, ❓), better German with the English meaning in brackets, and why. English help and unclear transcripts have separate filters. Under **Focus areas** use `### Grammar`, `### Vocabulary` and `### For next session`.

The reader supports the report’s specific Markdown conventions, including bold, italic and lists. It does not execute HTML or render arbitrary Markdown extensions.

## Hot reloading

Run `npm start` or `npm run dev` once and leave it running. If you were running an older version of Habla, stop it with Ctrl+C, start it again, and refresh your browser once. After that, saving a source file or pulling changes into the running checkout updates open tabs automatically.

- CSS updates in place.
- HTML, JavaScript and bundled asset edits refresh the page. Habla restores the automatically loaded session or example, tab, filters, selected correction, scroll position and practice progress when browser session storage is available.
- Editing `server.mjs` restarts the server. Keep the browser open while it reconnects.

The server watches app files only. Use **Sesiones** to rescan Markdown reports. After a full refresh, manually selected folders and files must be reopened due to browser permissions. The standalone `dist/Habla.html` is an offline snapshot. Rebuild it with `npm run build` after edits.

## Development

Run `npm test` for the parser tests and `npm run build` to regenerate the portable HTML from source. Start the local reader with `npm start`. For a static preview with the folder picker and no local report API, serve only the public assets or use `node --watch server.mjs --preview` on an appropriate network. Preview mode listens on all interfaces on port 3000.

DM Sans and Lora use the SIL Open Font License. Lucide icon licensing is included in `assets/`. The skyline, logo and avatars are local SVGs.

## Navigate a report

Use **Índice** to jump to a turn in **Transcripción**, a visible item in **Correcciones**, or a section of **Valoración** or **Práctica**. On narrow screens, tap **Índice** above the text to open the same list. Use Escape to close it.

For assessment topics, use Markdown headings like `### Lo que hiciste bien` or list labels like `- **Lo que hiciste bien:** …`. The reader also recognizes plain labels followed by a colon. Indent examples under a label to keep them together. **Nivel** comes from the summary when the assessment has no separate level section.
