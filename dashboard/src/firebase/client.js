import { db, storage } from "./config";
import { 
  collection, 
  doc, 
  getDoc, 
  getDocs, 
  setDoc, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  query, 
  where, 
  orderBy, 
  serverTimestamp 
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { defaultConfig } from "../config/defaultConfig";

// 1. Get/Set Admin Settings
export async function getEngineSettings() {
  try {
    const docRef = doc(db, "settings", "engine_config");
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      return { ...defaultConfig, ...docSnap.data() };
    } else {
      // Create if it doesn't exist
      await setDoc(docRef, defaultConfig);
      return defaultConfig;
    }
  } catch (error) {
    console.error("Error fetching settings:", error);
    return defaultConfig;
  }
}

export async function saveEngineSettings(settings) {
  try {
    const docRef = doc(db, "settings", "engine_config");
    await setDoc(docRef, settings, { merge: true });
    return true;
  } catch (error) {
    console.error("Error saving settings:", error);
    throw error;
  }
}

// 2. Fetch Fingerprints for Duplicate Detection
export async function getAllBlogFingerprints() {
  try {
    const colRef = collection(db, "blog_fingerprints");
    const snapshot = await getDocs(colRef);
    const fingerprints = [];
    snapshot.forEach(docSnap => {
      fingerprints.push({ id: docSnap.id, ...docSnap.data() });
    });
    return fingerprints;
  } catch (error) {
    console.error("Error fetching fingerprints:", error);
    return [];
  }
}

// 3. Save Fingerprints
export async function saveBlogFingerprints(blogId, shingleHashes) {
  try {
    const docRef = doc(db, "blog_fingerprints", blogId);
    await setDoc(docRef, { hashes: shingleHashes, updatedAt: serverTimestamp() });
  } catch (error) {
    console.error("Error saving fingerprint:", error);
  }
}

// 4. Save/Update Blog Post
export async function saveBlogPost(postData, coverImageFile, isEditing, editId = null) {
  try {
    let imageUrl = postData.image || "";

    // Handle Cover Image Upload
    if (coverImageFile) {
      const fileExtension = coverImageFile.name.split(".").pop();
      const fileName = `blog_${Date.now()}_${Math.random().toString(36).substring(2, 9)}.${fileExtension}`;
      const imageRef = ref(storage, `blog-covers/${fileName}`);
      const uploadResult = await uploadBytes(imageRef, coverImageFile);
      imageUrl = await getDownloadURL(uploadResult.ref);
    }

    const docData = {
      title: postData.title,
      subtitle: postData.subtitle || "",
      category: postData.category,
      company: postData.company,
      visibility: postData.visibility,
      content: postData.content,
      contentJson: postData.contentJson || null,
      excerpt: postData.content.replace(/[#*`_-]/g, "").substring(0, 150) + "...",
      image: imageUrl,
      authorName: postData.authorName,
      authorEmail: postData.authorEmail,
      authorPhoto: postData.authorPhoto,
      authorUid: postData.authorUid,
      slug: postData.slug || "",
      tags: postData.tags || "",
      seoTitle: postData.seoTitle || "",
      metaDescription: postData.metaDescription || "",
      canonicalUrl: postData.canonicalUrl || "",
      lastModified: serverTimestamp()
    };

    if (isEditing && editId) {
      const docRef = doc(db, "blogs", editId);
      await updateDoc(docRef, docData);
      return editId;
    } else {
      docData.createdAt = serverTimestamp();
      docData.likesCount = 0;
      docData.likes = [];
      docData.commentsCount = 0;
      docData.comments = [];
      docData.sharesCount = 0;
      
      const colRef = collection(db, "blogs");
      const docRef = await addDoc(colRef, docData);
      return docRef.id;
    }
  } catch (error) {
    console.error("Error saving blog post:", error);
    throw error;
  }
}

// 5. Get My Blog Posts
export async function getAuthorBlogs(authorUid) {
  try {
    const colRef = collection(db, "blogs");
    const q = query(colRef, where("authorUid", "==", authorUid));
    const snapshot = await getDocs(q);
    const blogs = [];
    snapshot.forEach(docSnap => {
      blogs.push({ id: docSnap.id, ...docSnap.data() });
    });
    // Sort client-side for simplicity to avoid index errors
    return blogs.sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0;
      const timeB = b.createdAt?.seconds || 0;
      return timeB - timeA;
    });
  } catch (error) {
    console.error("Error fetching author blogs:", error);
    return [];
  }
}

// 6. Delete Blog Post
export async function deleteBlogPost(blogId) {
  try {
    // Delete post
    await deleteDoc(doc(db, "blogs", blogId));
    // Delete fingerprint
    await deleteDoc(doc(db, "blog_fingerprints", blogId));
    return true;
  } catch (error) {
    console.error("Error deleting blog post:", error);
    throw error;
  }
}
