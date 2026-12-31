import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { JobApplication, ResumeProfile } from '../types/resume';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;
export async function testConnection(): Promise<void> {
  if (connectionTested) return;
  connectionTested = true;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await firebaseSignOut(auth);
}

function sanitizeDocId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 120);
  return cleaned || `cv-${Date.now()}`;
}

export async function saveResumeToCloud(uid: string, profile: ResumeProfile): Promise<void> {
  const resumeId = sanitizeDocId(profile.id);
  const path = `users/${uid}/resumes/${resumeId}`;
  try {
    const payload: Record<string, unknown> = {
      id: resumeId,
      ownerId: uid,
      name: (profile.name || 'Untitled Resume').slice(0, 120),
      targetRole: (profile.targetRole || '').slice(0, 160),
      isMaster: Boolean(profile.isMaster),
      parentId: profile.parentId ? sanitizeDocId(profile.parentId) : null,
      lastJobDescription: (profile.lastJobDescription || '').slice(0, 25000),
      settings: {
        templateId: profile.settings.templateId,
        pageSize: profile.settings.pageSize,
        density: profile.settings.density,
        accentColor: profile.settings.accentColor.slice(0, 20),
        sectionOrder: profile.settings.sectionOrder.slice(0, 15),
        hiddenSections: profile.settings.hiddenSections.slice(0, 15),
      },
      content: {
        ...profile.content,
        summary: (profile.content.summary || '').slice(0, 5000),
        skillGroups: profile.content.skillGroups.slice(0, 20),
        experience: profile.content.experience.slice(0, 25),
        projects: profile.content.projects.slice(0, 25),
        education: profile.content.education.slice(0, 15),
        certificates: profile.content.certificates.slice(0, 30),
        achievements: profile.content.achievements.slice(0, 30),
        customSections: profile.content.customSections.slice(0, 10),
      },
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, 'users', uid, 'resumes', resumeId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadResumesFromCloud(uid: string): Promise<ResumeProfile[]> {
  const path = `users/${uid}/resumes`;
  try {
    const q = query(
      collection(db, 'users', uid, 'resumes'),
      where('ownerId', '==', uid),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedIso =
        data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString();
      return {
        id: String(data.id || d.id),
        name: String(data.name || 'Untitled Resume'),
        targetRole: String(data.targetRole || ''),
        isMaster: Boolean(data.isMaster),
        parentId: data.parentId ? String(data.parentId) : null,
        lastJobDescription: data.lastJobDescription ? String(data.lastJobDescription) : undefined,
        updatedAt: updatedIso,
        settings: data.settings,
        content: data.content,
      } as ResumeProfile;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteResumeFromCloud(uid: string, resumeId: string): Promise<void> {
  const safeId = sanitizeDocId(resumeId);
  const path = `users/${uid}/resumes/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'resumes', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveApplicationToCloud(uid: string, app: JobApplication): Promise<void> {
  const appId = sanitizeDocId(app.id);
  const path = `users/${uid}/applications/${appId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'applications', appId), {
      id: appId,
      ownerId: uid,
      company: (app.company || 'Company').slice(0, 140),
      role: (app.role || 'Role').slice(0, 160),
      location: (app.location || '').slice(0, 120),
      status: app.status,
      appliedDate: (app.appliedDate || '').slice(0, 40),
      jobUrl: (app.jobUrl || '').slice(0, 600),
      salary: (app.salary || '').slice(0, 80),
      notes: (app.notes || '').slice(0, 3000),
      linkedResumeId: sanitizeDocId(app.linkedResumeId || ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadApplicationsFromCloud(uid: string): Promise<JobApplication[]> {
  const path = `users/${uid}/applications`;
  try {
    const q = query(
      collection(db, 'users', uid, 'applications'),
      where('ownerId', '==', uid),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const updatedIso =
        data.updatedAt instanceof Timestamp
          ? data.updatedAt.toDate().toISOString()
          : new Date().toISOString();
      return {
        id: String(data.id || d.id),
        company: String(data.company || ''),
        role: String(data.role || ''),
        location: String(data.location || ''),
        status: data.status || 'saved',
        appliedDate: String(data.appliedDate || ''),
        jobUrl: String(data.jobUrl || ''),
        salary: String(data.salary || ''),
        notes: String(data.notes || ''),
        linkedResumeId: String(data.linkedResumeId || ''),
        updatedAt: updatedIso,
      } as JobApplication;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function deleteApplicationFromCloud(uid: string, appId: string): Promise<void> {
  const safeId = sanitizeDocId(appId);
  const path = `users/${uid}/applications/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'applications', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
