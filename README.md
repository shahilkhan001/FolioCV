# FolioCV

<p align="center">
  <a href="https://foliocv-shahil.vercel.app/">
    <strong>🚀 Live Demo — Try FolioCV</strong>
  </a>
</p>

**A resume-building studio with professional templates, AI-assisted writing, ATS readiness analysis, cover letter generation, and job application tracking.**

FolioCV helps users create, customise, evaluate, and manage resumes from one workspace. Resume content is maintained separately from presentation, allowing users to switch between 11 templates, adjust page settings, reorder sections, and export polished documents.

[![Live Demo](https://img.shields.io/badge/demo-coming%20soon-1D4ED8?style=flat-square)](#)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0B1220)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![CSS](https://img.shields.io/badge/CSS-1572B6?style=flat-square&logo=css3&logoColor=white)](https://developer.mozilla.org/en-US/docs/Web/CSS)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![License: MIT](https://img.shields.io/badge/License-MIT-0B1220?style=flat-square)](LICENSE)

## Features

### Resume Studio
- Maintain multiple resume profiles, including a master resume and role-specific variants.
- Edit contact information, summaries, skills, experience, projects, education, certificates, achievements, and custom sections.
- Reorder sections using drag-and-drop or accessible ordering controls.
- Switch between A4 and US Letter page sizes, adjust layout density, and customise accent colours.
- View changes in a live resume preview.
- Expand and collapse editor sections independently.
- Restore the original sample resume after editing it.
- Remove an imported resume and return to the original sample without affecting unrelated saved profiles.

### Templates and exports
FolioCV includes 11 format-focused templates:

1. Classic ATS
2. Modern Tech
3. Gov / PSU Photo CV
4. Compact One-Page
5. Executive
6. Academic
7. LaTeX Software Engineer
8. Education-First
9. Two-Column Sidebar
10. Europass International
11. Finance & Consulting

Users can export resumes as PDF and editable DOCX documents, print resumes, and create or restore JSON backups. Exports support selectable text and clickable links, with template-specific formatting.

### AI-assisted tools
- **Resume import:** Extract structured information from PDF, DOCX, TXT, or pasted text.
- **Role tailoring:** Compare a resume with a job description and receive keyword-gap analysis and suggested edits.
- **Bullet polishing:** Generate alternative versions of experience and project bullets.
- **Cover letters:** Generate editable cover letters based on a selected resume and job description.

AI features require a Gemini API key configured on the server. Availability, quotas, and pricing depend on the Google AI account and model tier used.

### ATS readiness
- Run a local, rule-based resume review as content changes.
- Review checks for contact information, skills, summary length, action verbs, quantified results, bullet length, education, and overall content length.
- Use issue links to navigate to relevant editor sections.

The ATS score is a guidance tool based on FolioCV's checks; it is not a guarantee of passing a third-party applicant tracking system.

### Job application tracker
- Track companies, roles, locations, application dates, compensation, notes, and application status.
- Link an application to the resume profile used for that opportunity.
- Search and filter tracked applications.

### Local storage and optional cloud sync
- Use FolioCV in guest mode with browser-based local storage.
- Optionally sign in with Google and sync supported resume and application data through Firebase.
- Resume exports are generated in the browser.

## Technology stack

| Area | Technologies |
| :--- | :--- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Node.js, Express |
| AI integration | Google GenAI SDK |
| Validation and parsing | Zod, Mammoth |
| PDF export | jsPDF |
| DOCX export | docx |
| Authentication and cloud data | Firebase Authentication, Cloud Firestore |
| Icons | lucide-react |

## Project Structure

```text
foliocv/
├── api/
│   └── index.ts
├── doc/
│   ├── FIREBASE_SETUP.md
│   ├── firebase-config.example.json
│   └── PROJECT_IMPLEMENTATION.md
├── scripts/
│   ├── copy-vercel-assets.mjs
│   └── create-firebase-config.mjs
├── src/
│   ├── components/
│   │   └── ErrorBoundary.tsx
│   ├── data/
│   │   └── sampleResume.ts
│   ├── lib/
│   │   └── firebase.ts
│   ├── types/
│   │   └── resume.ts
│   ├── utils/
│   │   ├── atsChecker.ts
│   │   ├── docxExport.ts
│   │   ├── exportIcons.ts
│   │   ├── pdfExport.ts
│   │   └── resumeHelpers.ts
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
├── .env.example
├── .gitignore
├── firestore.rules
├── index.html
├── LICENSE
├── package.json
├── package-lock.json
├── README.md
├── server.ts
├── tsconfig.json
├── vercel.json
├── vite-env.d.ts
└── vite.config.ts
```

**Note:** `.env` and `firebase-applet-config.json` are intentionally excluded because they contain local configuration and should not be published.

For architecture, data models, API routes, Firebase setup, and implementation details, see [PROJECT_IMPLEMENTATION.md](doc/PROJECT_IMPLEMENTATION.md).

## Getting started

### Requirements
- Node.js 20.19+ or 22.12+ (Node.js 24 is also supported by the tested local setup).
- npm.

### Install dependencies

```bash
npm install
```

### Configure environment variables

Create a local `.env` file from the example:

```bash
cp .env.example .env
```

Add your Gemini API key:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

The key is used by the Express server and must not be added to client-side code or committed to version control. `PORT` is optional; the server defaults to port `3000`.

### Optional Firebase configuration

FolioCV supports optional Google Sign-In and Cloud Firestore synchronisation. Guest mode works without a Firebase account.

To enable cloud features:

1. Create your own Firebase project and register a Web App.
2. Configure Google Sign-In and Cloud Firestore.
3. Copy `doc/firebase-config.example.json` to the project root and rename it to `firebase-applet-config.json`.
4. Replace the placeholder values with your own Firebase Web App configuration.
5. Deploy the repository's `firestore.rules` to your Firestore database.
6. Add your local and deployed application domains to Firebase Authentication's authorised domains.

**Important:** Each developer must use their own Firebase project. The personal Firebase configuration file is excluded from Git.

For detailed instructions, see the [Firebase Setup Guide](doc/FIREBASE_SETUP.md).

### Run locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Run the Express server with the Vite development middleware. |
| `npm run build` | Build the frontend into `dist/`. |
| `npm run start` | Start the application server in production mode. |
| `npm run lint` | Run the TypeScript type-check. |
| `npm run preview` | Preview the Vite production build. |
| `npm run clean` | Remove generated build artifacts. |

## API endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| GET | `/api/health` | Backend health and configured model status. |
| POST | `/api/parse` | Parse resume files or text into structured resume content. |
| POST | `/api/tailor` | Analyse a resume against a job description. |
| POST | `/api/polish` | Generate improved alternatives for a resume bullet. |
| POST | `/api/cover-letter` | Generate a tailored cover letter. |

AI requests are handled by the backend so the Gemini API key is not exposed to the browser.

## Security and privacy

- Keep `GEMINI_API_KEY` on the server and out of source control.
- `.env` files are excluded through `.gitignore`; commit `.env.example` only.
- Firestore access is governed by the project's security rules.
- Guest-mode resume and tracker data is stored in the user's browser.
- When an AI feature is used, the relevant resume or job-description content is sent to the configured Gemini API for processing. Review the provider's current data-use terms before using sensitive personal information.

## Deployment

FolioCV is deployed on Vercel using a separate static frontend and serverless Express API.

**Live application:** https://foliocv-shahil.vercel.app/

### Deployment configuration

- Framework: Vite
- Frontend build: `npm run vercel-build`
- Output directory: `dist`
- Backend: Express serverless function
- API routes: `/api/*`
- Environment variables: Firebase configuration and `GEMINI_API_KEY`

The Gemini API key must remain server-side and must never be exposed in frontend code.

## Contributing

Issues and improvements are welcome. Please describe the change, include steps to reproduce bugs, and run the type-check and production build before submitting a pull request.

## License

This project is licensed under the [MIT License](LICENSE).

Copyright (c) 2026 Mohammad Sahil Khan.
