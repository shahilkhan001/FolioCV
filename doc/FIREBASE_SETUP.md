# Firebase Setup Guide

FolioCV supports optional Google Sign-In and Cloud Firestore synchronisation. You can use the application in guest mode without connecting Firebase.

If you want cloud synchronisation, configure your own Firebase project by following the instructions below.

## 1. Create a Firebase project

1. Visit the [Firebase Console](https://console.firebase.google.com/).
2. Select **Create a project**.
3. Enter a project name and complete the setup.
4. Google Analytics is optional for FolioCV.

## 2. Register a Web App

1. Open your Firebase project.
2. Go to Project Overview and select the Web App icon (`</>`).
3. Register a web application.
4. Give it a name, such as `FolioCV`.
5. Copy the Firebase configuration values provided by Firebase.

## 3. Configure Firebase Authentication

1. Open **Authentication → Sign-in method**.
2. Enable **Google** as a sign-in provider.
3. Configure the project support email.
4. Under Authentication settings, add your local and production application domains to the authorised domains list.

FolioCV requires authenticated users with verified email addresses for cloud write operations.

## 4. Set up Cloud Firestore

1. Open **Firestore Database** in the Firebase Console.
2. Create a Firestore database.
3. Choose a location appropriate for your application.
4. Use the default database ID unless you have configured a different database.

## 5. Configure the application

1. Open `doc/firebase-config.example.json` in the FolioCV repository.
2. Copy the file into the project's root directory.
3. Rename the copied file to `firebase-applet-config.json`.
4. Replace the placeholder values with the configuration from your own Firebase project.

The resulting file must be located at:

```text
foliocv/firebase-applet-config.json
```

Do not commit this file to Git. It is excluded through `.gitignore`.

## 6. Deploy Firestore security rules

FolioCV includes its Firestore security rules in `firestore.rules`.

Deploy these rules to your own Firebase project's Firestore database using the Firebase Console or Firebase CLI.

The rules restrict access to authenticated users' own resume and job application documents and validate supported document structures.

Do not replace these rules with unrestricted public read/write rules.

## 7. Run FolioCV

After configuring Firebase, return to the project root and install dependencies if you have not already done so:

```bash
npm install
```

Start the application:

```bash
npm run dev
```

Open:

http://localhost:3000

You can now use Google Sign-In and cloud synchronisation with your own Firebase project.

## 8. Important security notes

- Never publish private service-account keys or other server credentials.
- Firebase web configuration values are client-side configuration, not substitutes for security rules.
- Keep Firestore security rules deployed and properly maintained.
- Configure appropriate API restrictions for your Firebase API key.
- Keep your own Firebase project separate from the original developer's project.
- Firebase usage may be subject to quotas and pricing depending on your account and usage.

## Guest mode

Firebase is optional. Users can continue using FolioCV in guest mode without configuring Google Sign-In or Cloud Firestore.

For additional information about FolioCV, see the main [README](../README.md).