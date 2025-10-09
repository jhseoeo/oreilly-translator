# SvelteKit Chrome Extension Template

A modern Chrome extension template built with SvelteKit, TypeScript, and Tailwind CSS v4.

## Features

- **SvelteKit**: Full-featured framework with routing, SSG support
- **TypeScript**: Type-safe development for extension scripts
- **Svelte 5**: Latest Svelte with modern reactivity
- **Tailwind CSS v4**: Utility-first CSS framework
- **ESBuild**: Fast bundling for background and content scripts
- **Automated Build**: Automatic manifest generation and script bundling
- **Chrome Extension Manifest V3**: Latest extension platform

## Project Structure

```
.
├── src/
│   ├── routes/
│   │   └── popup.html/          # Extension popup (SvelteKit route)
│   ├── background/
│   │   └── service-worker.ts    # Background service worker
│   ├── content/
│   │   └── content-script.ts    # Content script injected into pages
│   └── lib/                     # Shared components and utilities
├── scripts/
│   ├── bundle.mjs               # Bundles TypeScript scripts with esbuild
│   ├── generate-manifest.ts     # Generates manifest.json
│   └── remove-inline-scripts.mjs # Extracts inline scripts for CSP
├── static/                      # Static assets
└── build/                       # Output directory
```

## Getting Started

### Prerequisites

- Node.js 18+
- npm, pnpm, or yarn

### Installation

```bash
npm install
```

### Development

```bash
npm run dev
```

This starts the development server for the popup UI. To test the extension:

1. Run `npm run build`
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode"
4. Click "Load unpacked" and select the `build` directory

### Building for Production

```bash
npm run build
```

This command:
1. Builds the SvelteKit app (popup UI)
2. Removes inline scripts (CSP compliance)
3. Generates `manifest.json` with proper configuration
4. Bundles background service worker and content script with esbuild

Output is placed in the `build/` directory, ready to be loaded as an unpacked extension or packaged for distribution.

## Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build extension for production
- `npm run preview` - Preview production build
- `npm run check` - Run type checking
- `npm run check:watch` - Run type checking in watch mode
- `npm run lint` - Lint code with ESLint and Prettier
- `npm run format` - Format code with Prettier

## Extension Configuration

Edit `scripts/generate-manifest.ts` to customize:
- Extension name, version, description
- Permissions and host permissions
- Content script match patterns
- Background service worker configuration
- Popup settings

## Tech Stack

- **Framework**: SvelteKit 2
- **Language**: TypeScript 5
- **UI Library**: Svelte 5
- **Styling**: Tailwind CSS 4
- **Bundler**: Vite 7 + ESBuild
- **Linting**: ESLint 9 + Prettier 3
- **Adapter**: @sveltejs/adapter-static

## Key Concepts

### Popup UI
The popup is a SvelteKit route (`src/routes/popup.html/+page.svelte`) that gets built as a static page. This allows you to use the full power of SvelteKit for your extension popup.

### Background Service Worker
The background service worker (`src/background/service-worker.ts`) is bundled separately with esbuild and runs persistently in the background.

### Content Scripts
Content scripts (`src/content/content-script.ts`) are injected into web pages and bundled with esbuild.

### CSP Compliance
The build process automatically extracts inline scripts to separate files to comply with Chrome Extension Content Security Policy.

## License

MIT
