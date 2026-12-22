import { initializeApp } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/13.3.0/firebase-firestore.js";

export const app = initializeApp({
    apiKey: "AIzaSyA2GpFBQlDgbE6iOHHcVdqp_j_qeR2-pfg",
    authDomain: "auth.khien.io.vn",
    projectId: "flashcards-6f2ca",
    storageBucket: "flashcards-6f2ca.firebasestorage.app",
    messagingSenderId: "1031702403413",
    appId: "1:1031702403413:web:0d68d29293d4bb7a5a37dc",
});
export const auth = getAuth(app);
export const db = getFirestore(app, "flashcards");
