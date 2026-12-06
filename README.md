# SplitSimple

SplitSimple is a small browser tool for splitting shared expenses. Add people, log who paid for what, and see who owes who.

## Features

- **People & expenses** – Add people, then record expenses with payer, amount, and who the expense was for.
- **Flexible splits** – Split an expense between everyone or only selected people.
- **Balances** – See who owes money and who should get money back.
- **Settlement suggestions** – A simple "who pays who" list to settle up.
- **Copy summary** – Copy a plain-text summary of balances and settlements.
- **Local-only** – Runs in your browser. No account, no upload.
- **Auto-save** – Your list is saved in LocalStorage.
- **Offline-ready** – Includes a basic manifest and service worker.

## How to use

1. Open `index.html` in a browser (or visit the GitHub Pages site).
2. Add the people in the group.
3. Add each expense (amount, who paid, and who it was split between).
4. Check the summary to see balances and settlements.

## Run locally

No build step required. Open `index.html` in a modern browser.

## Project structure

```text
SplitSimple/
├── index.html      # App structure
├── styles.css      # Styling and themes
├── app.js          # Expense logic and UI behavior
├── favicon.svg     # Site icon
├── manifest.json   # PWA manifest
├── sw.js           # Simple offline cache
├── LICENSE         # MIT license
└── README.md
```

## License

This project is licensed under the [MIT License](LICENSE).
