# FolioCV — Project Implementation Guide

## 1. Product overview

FolioCV is a resume and career-document workspace that combines structured resume editing, format-focused templates, AI-assisted writing, ATS readiness checks, cover letter creation, and job application tracking.

The application separates resume content from its presentation. A resume profile stores candidate information and preferences; template components render that profile into different document layouts. This allows users to revise content once and reuse it across multiple formats and role-specific versions.

Core capabilities include:

- Structured resume profiles and role-specific variants.
- 11 resume templates with page and layout controls.
- Live preview, section ordering, and editor controls.
- PDF, DOCX, print, and JSON backup workflows.
- Local ATS readiness analysis.
- AI resume parsing, role tailoring, bullet polishing, and cover letter generation.
- Job application tracking.
- Optional Google authentication and Firestore synchronisation.
- Sample-resume restoration and imported-resume removal.

## 2. Technology stack

| Layer | Technology | Responsibility |
| :--- | :--- | :--- |
| Frontend | React, TypeScript | UI, editing state, preview, and client-side workflows |
| Build tooling | Vite | Development server and production frontend build |
| Styling | Tailwind CSS v4 | Layout, responsive styling, and design tokens |
| Backend | Node.js, Express | API endpoints and production static-file serving |
| AI integration | `@google/genai` | Gemini-powered parsing and writing operations |
| Request validation | Zod | Validation of API request payloads |
| DOCX parsing | Mammoth | Text extraction from uploaded Word documents |
| PDF export | jsPDF | Client-side PDF generation |
| DOCX export | `docx` | Client-side Word document generation |
| Authentication and cloud sync | Firebase | Google Sign-In and Cloud Firestore |
| Icons | lucide-react | Interface icons |

Dependencies are managed with npm and recorded in `package-lock.json`.

## 3. Application architecture

FolioCV uses a full-stack Node.js application with a React single-page frontend and an Express API.

### 3.1 Browser application

The React application is responsible for:

- Rendering the Home, Studio, Templates, Cover Letter, and Tracker views.
- Managing resume profiles and editor interactions.
- Rendering the live resume preview.
- Running the ATS readiness checker locally.
- Generating PDF, DOCX, and JSON backup files in the browser.
- Managing local guest-mode data.
- Performing optional Firebase authentication and cloud synchronisation.
- Calling the Express API for AI-powered operations.

### 3.2 Express server

`server.ts` provides the backend and serves the frontend in production.

Responsibilities include:

- Exposing the `/api/*` endpoints.
- Validating incoming request bodies with Zod.
- Accessing the Gemini API using the server-side `GEMINI_API_KEY`.
- Extracting text from supported DOCX uploads.
- Returning structured results to the browser.
- Serving the compiled frontend and supporting SPA routes in production.

The Gemini API key is not included in browser bundles.

### 3.3 Firebase services

Firebase is optional. Guest mode uses browser storage and does not require a Firebase account.

When configured, Firebase provides Google authentication and Cloud Firestore storage for supported user-owned resume and application data. Access is controlled by `firestore.rules`.

## 4. Project structure

```text
foliocv/
├── doc/
│   └── PROJECT_IMPLEMENTATION.md
├── src/
│   ├── components/
│   │   ├── editor/
│   │   │   └── ResumeEditor.tsx
│   │   ├── templates/
│   │   │   ├── ResumeTemplates.tsx
│   │   │   └── TemplatePicker.tsx
│   │   ├── tools/
│   │   │   ├── ImportPanel.tsx
│   │   │   └── TailorAtsPanel.tsx
│   │   └── views/
│   │       ├── HomeView.tsx
│   │       ├── TemplateGalleryView.tsx
│   │       ├── CoverLetterView.tsx
│   │       └── JobTrackerView.tsx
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
├── server.ts
├── firebase-applet-config.json
├── firestore.rules
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

## 5. Resume data model and state

Shared TypeScript definitions are maintained in `src/types/resume.ts`. The principal entities are resume profiles, job applications, and cover-letter drafts.

### 5.1 Resume profile

A resume profile combines metadata, settings, and structured content.

**Profile metadata** includes an identifier, display name, target role, master/variant relationships, and update information.

**Resume settings** include:

- Template identifier.
- Page size: A4 or US Letter.
- Layout density.
- Accent colour.
- Section order.
- Hidden sections.

**Resume content** can include:

- Contact information and profile links.
- Headline and summary.
- Categorised skill groups.
- Work experience and bullet points.
- Projects and technology details.
- Education and academic scores.
- Certificates and achievements.
- Custom sections.
- Optional personal details, declaration, and passport photograph.

Visibility settings allow content to be retained in a profile while excluded from the rendered document.

### 5.2 Job applications

A tracked application records the company, role, location, status, dates, job URL, compensation information, notes, and the resume profile associated with the application.

### 5.3 Cover-letter drafts

A cover-letter draft stores the selected resume relationship, company and role details, recipient, tone, job-description or instruction context, subject, greeting, body paragraphs, and sign-off.

### 5.4 Persistence

Guest-mode data is stored in browser `localStorage`. The application maintains saved resume profiles, the active profile identifier, job applications, and the active cover-letter draft.

Undo and redo use in-memory history snapshots. When Firebase is configured and the user signs in, supported data is synchronised with Cloud Firestore under user-owned paths.

## 6. Resume templates

The template catalogue is defined in `src/data/sampleResume.ts`; the live document renderer is implemented in `src/components/templates/ResumeTemplates.tsx`.

| Template | Design focus |
| :--- | :--- |
| Classic ATS | Single-column, parser-friendly layout |
| Modern Tech | Contemporary technical-resume styling |
| Gov / PSU Photo CV | Formal layout with optional passport photo and declaration |
| Compact One-Page | Dense layout for concise resumes |
| Executive | Leadership-focused presentation |
| Academic | Education and research-oriented presentation |
| LaTeX Software Engineer | TeX-inspired technical layout |
| Education-First | Degree, skills, and projects prioritised |
| Two-Column Sidebar | Sidebar-based information hierarchy |
| Europass International | Structured international CV layout |
| Finance & Consulting | Formal tabular presentation |

Template selection changes presentation settings while preserving the underlying resume content. Page size, density, accent colour, and section order are managed through profile settings.

## 7. Editor and profile management

The Studio provides an editor, format controls, ATS and role-tailoring tools, and resume import.

### 7.1 Editor sections

Resume sections are edited through an accordion interface. A section can be expanded or collapsed by activating its header. The editor supports section visibility and ordering controls, including accessible ordering alternatives.

### 7.2 Profile operations

Users can create blank profiles, clone variants, rename profiles, and delete profiles. The sample profile is generated from the application's sample-profile factory.

### 7.3 Restore default sample resume

The Studio provides a confirmed restoration action for the sample profile. It recreates the original sample content and relevant settings using the existing sample-profile factory. The active preview and ATS report update after restoration, and the restored state is persisted through the configured persistence mechanism. The restoration action participates in the supported undo/redo workflow.

### 7.4 Remove imported resume

Imported resume content can be removed through a confirmed action. The workflow distinguishes an imported profile from a sample profile whose content was replaced during import:

- If the sample profile was overwritten, its original content is restored in place.
- If the import created a separate profile, that imported profile is removed and the application returns to the sample profile.

The operation is scoped to the imported resume and is designed to preserve unrelated saved resume profiles, job applications, and cover-letter drafts.

## 8. Resume import and input processing

The Import panel accepts supported PDF, DOCX, and TXT documents, as well as pasted text. The backend parses the supplied content into structured resume data for the editor.

DOCX text extraction is handled by Mammoth on the server. PDF and text input are processed through the resume-parsing API workflow.

The import workflow maps parsed information into the application's resume content model. Imported information can then be reviewed and edited in the Studio.

## 9. ATS readiness checker

`src/utils/atsChecker.ts` evaluates the active resume locally and returns a score, word count, bullet counts, and actionable issues.

The checks include:

- Contact information completeness and validity.
- Presence of profile links.
- Template-specific photo requirements.
- Summary presence and length.
- Visible skill count.
- Experience and project bullet availability.
- Strong action-verb usage.
- Passive or weak bullet openers.
- Quantified results.
- Bullet length.
- Education and academic score presence.
- Overall content length.

The checker is rule-based. It does not contact an external ATS service and cannot guarantee how a third-party recruitment system will parse or rank a resume. The score is intended as an editing aid.

## 10. AI-powered features

AI operations are routed through the Express backend. The server reads `GEMINI_API_KEY` from its environment and communicates with the configured Gemini model using the Google GenAI SDK.

### 10.1 Resume parsing

The parsing endpoint converts supported resume documents or pasted text into structured resume content.

### 10.2 Role tailoring

The tailoring endpoint compares a resume with a supplied job description and returns keyword analysis and suggested content changes.

### 10.3 Bullet polishing

The polishing endpoint generates alternative wording for an individual resume bullet, using role and section context where provided. Users can review alternatives before applying a change.

### 10.4 Cover-letter generation

The cover-letter endpoint generates a draft using the selected resume profile and supplied role, company, tone, and job-description context. Generated content remains editable in the Cover Letter Studio.

AI output should be reviewed before use. Users should verify that generated statements accurately represent their experience and qualifications.

## 11. Document generation

### 11.1 PDF export

PDF files are generated in the browser using jsPDF. The exporter renders document text and layout elements, supports the available templates and page sizes, and can include clickable contact and profile links.

### 11.2 DOCX export

Word documents are generated in the browser using the `docx` library. The exporter builds editable document content and applies layout and pagination rules for headings, skills, links, and other resume sections.

### 11.3 Print and JSON backup

The application supports browser printing and JSON backup/restore. JSON backups allow resume data to be saved and imported separately from the PDF and DOCX presentation formats.

## 12. Cover Letter Studio

The Cover Letter Studio creates and edits cover letters associated with a resume profile. It supports the available writing tones, job-description context, inline editing, paragraph management, and PDF/DOCX export.

The AI-generated draft is editable; users retain control over the final text.

## 13. Job application tracker

The tracker records job opportunities and their progress. It supports status-based organisation, searching, editing, and linking an application to the resume profile used for that opportunity. Its responsive interface presents application information in layouts suited to desktop and mobile screens.

## 14. Backend API reference

The Express server exposes the following routes:

| Method | Endpoint | Purpose |
| :--- | :--- | :--- |
| GET | `/api/health` | Return backend health and configured model information |
| POST | `/api/parse` | Parse resume documents or text into structured content |
| POST | `/api/tailor` | Analyse resume alignment with a job description |
| POST | `/api/polish` | Generate alternative wording for a resume bullet |
| POST | `/api/cover-letter` | Generate a tailored cover letter |

Request payloads are validated on the server. The Gemini API key remains server-side.

## 15. Security, privacy, and configuration

### 15.1 Environment variables

The local `.env` file contains server-only configuration:

```env
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"
```

`PORT` may optionally be set to override the default server port. Do not commit `.env` or expose the Gemini API key in frontend code.

### 15.2 Firebase

Firebase web configuration is used by the client integration. Firestore access is controlled by `firestore.rules`, which should be deployed to the matching Firebase project. Authentication authorised domains must include the domains on which Google Sign-In is used.

### 15.3 User data and AI requests

Guest-mode resume and tracker data is stored in the browser. When cloud sync is enabled, supported data is stored in the user's Firestore account.

When a user invokes an AI feature, the relevant resume, job-description, or writing content is sent to the configured Gemini API for processing. Users should review the provider's current data-use terms and avoid sending information they do not wish to share with that service.

## 16. Build and run

### Requirements

- Node.js compatible with Vite 8 (Node.js 20.19+ or 22.12+).
- npm.

### Install dependencies

```bash
npm install
```

### Development

```bash
npm run dev
```

The development script starts the Express server with Vite middleware. The local application is available at `http://localhost:3000` by default.

### Type-check

```bash
npm run lint
```

### Production build

```bash
npm run build
```

The frontend production bundle is written to `dist/`.

### Production start

```bash
npm run start
```

The production server serves the built frontend and API routes. The deployment runtime must support the configured Node.js server entry point.

## 17. Deployment architecture

FolioCV is not a static-only frontend. The React application is built into `dist/`, while the Express server handles AI API requests and serves the frontend in production.

A production host must support:
- A compatible Node.js runtime.
- The `npm run build` build step.
- The `npm run start` server process, or an equivalent supported server entry point.
- The server-side `GEMINI_API_KEY` environment variable.
- Firebase authorised-domain configuration when cloud authentication is enabled.

A static hosting configuration that serves only `dist/` will not provide the Express API. If a serverless platform is selected, the API routes must be adapted to that platform's function model before deployment.

## 18. Quality checks

The project should be validated before release with:

```bash
npm run lint
npm run build
```

Functional verification should include resume editing, template switching, PDF and DOCX export, import, ATS recalculation, AI operations, profile restoration, imported-resume removal, cover-letter generation, and tracker workflows.
