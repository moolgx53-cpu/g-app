// Import the functions you need from the SDKs you need
import firebase from "firebase/compat/app";
import "firebase/compat/firestore";
import "firebase/compat/auth";
import "firebase/compat/messaging";

// Your web app's Firebase configuration
const firebaseConfig = {
  apiKey: "AIzaSyDDPhUVU6owEQKe1J1lfH6r4w_N10yDdQ0",
  authDomain: "clava-academy-c1040.firebaseapp.com",
  projectId: "clava-academy-c1040",
  storageBucket: "clava-academy-c1040.firebasestorage.app",
  messagingSenderId: "912610561088",
  appId: "1:912610561088:web:3f17d777c2b325ac7e63a5"
};

// Initialize Firebase
const app = !firebase.apps.length ? firebase.initializeApp(firebaseConfig) : firebase.app();
export const db = app.firestore();
export const auth = app.auth();

let messagingInstance: firebase.messaging.Messaging | null = null;
try {
  if (typeof window !== 'undefined' && firebase.messaging.isSupported()) {
    messagingInstance = app.messaging();
  }
} catch (e) {
  console.warn('Firebase Messaging is not supported in this environment:', e);
}
export const messaging = messagingInstance;

export default app;
export { firebase };
