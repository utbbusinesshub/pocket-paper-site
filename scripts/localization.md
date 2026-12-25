# PawperPDF locale build
The English pages remain the source templates. GitHub Pages runs `python3 scripts/localize.py dist` after assembling the website. The script generates 27 static canonical pages (home and eight tool pages in English, Malay and Russian), preserves the existing signing locale URLs, and generates a reciprocal hreflang group and sitemap. The legacy /preview/ route is still available and has a homepage canonical.

The route table in localize.py defines matching tool routes. The home language menu preserves a selected embedded tool through an allowlisted ?tool parameter; dedicated page menus link to the same tool. Loaded files are never stored across routes. A confirmation warns before a language switch would discard them.

Translation entries use the English text as keys and [Russian, Malay] as values. locales-static.json covers HTML, page metadata and accessibility labels; locales-extra.json covers dynamic UI, errors, dialogs and the known pending SEO text. The builder fails on unrecognized English display text on a translated page instead of silently publishing a mixed-language interface. It also produces the shared site-locales.mjs dictionary used by app.js. Native file picker/print UI follows browser or OS language. Sample PDF file content remains explicitly labelled English; standard PDF fonts still have their original alphabet limitations for watermarks and custom page numbering.

No PDF engine, tool IDs or processing algorithms have been replaced. Site-local fonts remain self-hosted.
