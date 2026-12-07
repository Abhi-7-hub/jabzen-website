/**
 * portfolio.js - Dynamic Portfolio Loading
 * JABZEN Portfolio
 * 
 * Loads portfolio projects from Firebase Firestore and renders them
 * on the portfolio page, homepage selected work, and project detail pages.
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-app.js";
import {
  getFirestore,
  collection,
  query,
  where,
  orderBy,
  getDocs,
  doc,
  getDoc,
  limit
} from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyBcIssLEiimq-t9PgvcqWKRtSNCAKZcS-Y",
  authDomain: "jabzen-e13ff.firebaseapp.com",
  projectId: "jabzen-e13ff",
  storageBucket: "jabzen-e13ff.firebasestorage.app",
  messagingSenderId: "966829347484",
  appId: "1:966829347484:web:bf7accd5d9370efa601359"
};

// Initialize Firebase
let app;
try {
  app = initializeApp(firebaseConfig, 'portfolio-app');
} catch (e) {
  // App may already be initialized
  app = initializeApp(firebaseConfig);
}
const db = getFirestore(app);

/** Category slug to display label */
function getCategoryLabel(slug) {
  const labels = {
    'social-media': 'Social Media',
    'brand-creative': 'Brand & Creative',
    'graphic-design': 'Graphic Design',
    'reels-video': 'Reels & Video',
    'content-strategy': 'Content Strategy',
    'digital-marketing': 'Digital Marketing',
    'seo': 'SEO'
  };
  return labels[slug] || slug || 'Work';
}

/** Get the URL for a project */
function getProjectUrl(project, isInWorkDir) {
  const prefix = isInWorkDir ? '../' : '';
  if (project.slug === 'igpl') return `${prefix}work/igpl`;
  return `${prefix}work/project?id=${project.id}`;
}

/** Create a card size class based on index and featured status */
function getCardSize(project, index) {
  if (project.featured) return 'portfolio-card--lg';
  const pattern = ['portfolio-card--md', 'portfolio-card--sm', 'portfolio-card--md', 'portfolio-card--md', 'portfolio-card--lg', 'portfolio-card--sm'];
  return pattern[index % pattern.length];
}

/** Create portfolio card HTML */
function createPortfolioCard(project, index) {
  const size = getCardSize(project, index);
  const url = getProjectUrl(project, false);
  const category = getCategoryLabel(project.category);
  const imgHtml = project.coverImage
    ? `<img src="${project.coverImage}" alt="${project.title}" loading="lazy">`
    : `<div class="portfolio-card-placeholder">${project.clientName ? project.clientName[0] : '?'}</div>`;

  return `
    <a href="${url}" class="portfolio-card ${size} reveal" data-category="${project.category || 'all'}" aria-label="${project.title} – ${project.clientName || ''}">
      ${imgHtml}
      <div class="portfolio-card-overlay">
        <span class="portfolio-card-cat">${category}</span>
        <div class="portfolio-card-name">${project.title}</div>
        ${project.clientName ? `<div class="portfolio-card-client">${project.clientName}</div>` : ''}
      </div>
    </a>
  `;
}

/** Create a selected-work card for homepage */
function createSelectedWorkCard(project, index) {
  const url = getProjectUrl(project, false);
  const category = getCategoryLabel(project.category);
  const isFeatured = project.featured && index === 0;
  const featuredClass = isFeatured ? 'selected-work-card--featured' : '';
  const imgHtml = project.coverImage
    ? `<img src="${project.coverImage}" alt="${project.title}" loading="lazy">`
    : `<div style="width:100%;height:100%;background:linear-gradient(135deg,var(--soft),var(--border-color));display:flex;align-items:center;justify-content:center;font-family:var(--font-heading);font-size:3rem;color:var(--text-secondary);opacity:0.5;">${project.clientName ? project.clientName[0] : '★'}</div>`;

  return `
    <a href="${url}" class="selected-work-card ${featuredClass} reveal" aria-label="${project.title}">
      ${imgHtml}
      <div class="selected-work-card-overlay">
        <span class="selected-work-card-category">${category}</span>
        <div class="selected-work-card-title">${project.title}</div>
        ${project.clientName ? `<div class="selected-work-card-client">${project.clientName}</div>` : ''}
      </div>
    </a>
  `;
}

/** Load all published projects from Firestore */
async function fetchProjects() {
  try {
    const q = query(
      collection(db, 'projects'),
      where('published', '==', true),
      orderBy('displayOrder', 'asc')
    );
    const snapshot = await getDocs(q);
    return snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch (err) {
    // If index not ready, try without orderBy
    try {
      const q2 = query(collection(db, 'projects'), where('published', '==', true));
      const snapshot2 = await getDocs(q2);
      return snapshot2.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (err2) {
      console.error('Portfolio: Failed to fetch projects:', err2);
      return [];
    }
  }
}

/** Render portfolio grid */
function renderPortfolioGrid(projects, filter) {
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;

  const filtered = filter === 'all'
    ? projects
    : projects.filter(p => p.category === filter);

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="portfolio-empty">
        <i class="fa-solid fa-layer-group" style="font-size:2.5rem;color:var(--border-color);margin-bottom:1rem;"></i>
        <h3>No projects in this category yet</h3>
        <p>Check back soon or view <a href="?" style="color:var(--brand-primary);">all work</a>.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map((p, i) => createPortfolioCard(p, i)).join('');

  // Trigger reveal animations
  setTimeout(() => {
    document.querySelectorAll('.portfolio-card.reveal').forEach(el => el.classList.add('is-visible'));
  }, 100);
}

/** Initialize portfolio filter buttons */
function initPortfolioFilter(projects) {
  const buttons = document.querySelectorAll('.portfolio-filter-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      buttons.forEach(b => { b.classList.remove('active'); b.setAttribute('aria-selected', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      renderPortfolioGrid(projects, btn.dataset.filter || 'all');
    });
  });

  // Check URL param for initial filter
  const urlParams = new URLSearchParams(window.location.search);
  const filterParam = urlParams.get('filter');
  if (filterParam) {
    const matchBtn = document.querySelector(`[data-filter="${filterParam}"]`);
    if (matchBtn) matchBtn.click();
  }
}

/** Load portfolio page */
async function loadPortfolioPage() {
  const loading = document.getElementById('portfolio-loading');
  const grid = document.getElementById('portfolio-grid');
  if (!grid) return;

  const projects = await fetchProjects();

  if (loading) loading.remove();

  renderPortfolioGrid(projects, 'all');
  initPortfolioFilter(projects);
}

/** Load featured projects for homepage */
async function loadFeaturedProjects() {
  const container = document.getElementById('selected-work-grid');
  if (!container) return;

  try {
    let projects = [];
    try {
      const q = query(
        collection(db, 'projects'),
        where('published', '==', true),
        where('featured', '==', true),
        orderBy('displayOrder', 'asc'),
        limit(4)
      );
      const snapshot = await getDocs(q);
      projects = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    } catch (e) {
      // Try without compound query if index not set up
      const q2 = query(collection(db, 'projects'), where('published', '==', true), limit(4));
      const snap2 = await getDocs(q2);
      projects = snap2.docs.map(d => ({ id: d.id, ...d.data() })).filter(p => p.featured);
    }

    if (projects.length === 0) {
      // Show placeholder cards with helpful message
      container.innerHTML = `
        <div class="selected-work-placeholder reveal is-visible" style="aspect-ratio:4/3;">
          <i class="fa-solid fa-layer-group" style="font-size:2rem;color:var(--border-color);"></i>
          <p style="font-size:0.8rem;color:var(--text-secondary);margin:0;">Add projects via admin dashboard</p>
        </div>
        <div class="selected-work-placeholder reveal is-visible" style="aspect-ratio:4/3;">
          <i class="fa-solid fa-layer-group" style="font-size:2rem;color:var(--border-color);"></i>
          <p style="font-size:0.8rem;color:var(--text-secondary);margin:0;">Featured projects appear here</p>
        </div>
      `;
      return;
    }

    container.innerHTML = projects.map((p, i) => createSelectedWorkCard(p, i)).join('');
    setTimeout(() => {
      container.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
    }, 100);
  } catch (err) {
    console.error('Portfolio: Failed to load featured projects:', err);
  }
}

/** Load single project detail */
async function loadProjectDetail() {
  const params = new URLSearchParams(window.location.search);
  const projectId = params.get('id');

  const loadingEl = document.getElementById('project-loading');
  const contentEl = document.getElementById('project-content');
  const notFoundEl = document.getElementById('project-not-found');

  if (!projectId) {
    if (loadingEl) loadingEl.style.display = 'none';
    if (notFoundEl) notFoundEl.style.display = 'block';
    return;
  }

  try {
    const docRef = doc(db, 'projects', projectId);
    const docSnap = await getDoc(docRef);

    if (!docSnap.exists() || !docSnap.data().published) {
      if (loadingEl) loadingEl.style.display = 'none';
      if (notFoundEl) notFoundEl.style.display = 'block';
      return;
    }

    const project = { id: docSnap.id, ...docSnap.data() };

    // Update page title and meta
    document.title = `${project.seoTitle || project.title} | JABZEN`;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) metaDesc.content = project.seoDesc || project.shortDesc || project.title;

    // Populate content
    const setText = (id, val) => { const el = document.getElementById(id); if (el && val) el.textContent = val; };
    const setHtml = (id, val) => { const el = document.getElementById(id); if (el && val) el.innerHTML = val; };
    const show = (id) => { const el = document.getElementById(id); if (el) el.style.display = ''; };
    const hide = (id) => { const el = document.getElementById(id); if (el) el.style.display = 'none'; };

    setText('project-breadcrumb', project.title);
    setText('project-title', project.title);
    setText('project-category', getCategoryLabel(project.category));
    setText('project-short-desc', project.shortDesc || '');
    setText('project-role', project.myRole || 'Social Media Manager');
    setText('project-client', project.clientName || '');
    setText('project-date', project.projectDate || '');

    // Description
    if (project.detailDesc) {
      setHtml('project-detail-desc', project.detailDesc.replace(/\n/g, '<br>'));
    }

    // Cover image
    if (project.coverImage) {
      const img = document.getElementById('project-cover-img');
      if (img) { img.src = project.coverImage; img.alt = project.title; }
      show('project-cover-wrap');
    }

    // Responsibilities
    if (project.responsibilities && project.responsibilities.length > 0) {
      const respEl = document.getElementById('project-responsibilities');
      if (respEl) {
        respEl.innerHTML = project.responsibilities.map((r, i) => `
          <li class="igpl-responsibility-item">
            <span class="igpl-responsibility-num">${String(i+1).padStart(2,'0')}</span>
            <div><p style="font-size:0.9rem;color:var(--text-secondary);margin:0;">${r}</p></div>
          </li>
        `).join('');
      }
      show('project-resp-section');
    }

    // Gallery
    if (project.galleryImages && project.galleryImages.length > 0) {
      const galleryEl = document.getElementById('project-gallery');
      if (galleryEl) {
        galleryEl.innerHTML = project.galleryImages.map(url => `
          <div class="igpl-gallery-item">
            <img src="${url}" alt="${project.title} work sample" loading="lazy">
          </div>
        `).join('');
      }
      show('project-gallery-section');
    }

    // Videos
    if (project.videoLinks && project.videoLinks.length > 0) {
      const videosEl = document.getElementById('project-videos');
      if (videosEl) {
        videosEl.innerHTML = project.videoLinks.map(url => {
          // Convert YouTube URLs to embed
          const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([\w-]+)/);
          if (ytMatch) {
            return `<div style="position:relative;padding-bottom:56.25%;border-radius:12px;overflow:hidden;">
              <iframe src="https://www.youtube.com/embed/${ytMatch[1]}" style="position:absolute;inset:0;width:100%;height:100%;border:none;" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe>
            </div>`;
          }
          return `<a href="${url}" target="_blank" rel="noopener" class="btn btn-outline" style="display:inline-flex;gap:0.5rem;align-items:center;"><i class="fa-solid fa-play"></i>Watch Video</a>`;
        }).join('');
      }
      show('project-videos-section');
    }

    // Social links
    if (project.socialLinks && Object.keys(project.socialLinks).some(k => project.socialLinks[k])) {
      const socialEl = document.getElementById('project-social-links');
      if (socialEl) {
        const links = [];
        if (project.socialLinks.instagram) links.push(`<a href="${project.socialLinks.instagram}" target="_blank" rel="noopener" class="btn btn-outline" style="gap:0.5rem;"><i class="fa-brands fa-instagram"></i>Instagram</a>`);
        if (project.socialLinks.linkedin) links.push(`<a href="${project.socialLinks.linkedin}" target="_blank" rel="noopener" class="btn btn-outline" style="gap:0.5rem;"><i class="fa-brands fa-linkedin"></i>LinkedIn</a>`);
        if (project.socialLinks.x) links.push(`<a href="${project.socialLinks.x}" target="_blank" rel="noopener" class="btn btn-outline" style="gap:0.5rem;"><i class="fa-brands fa-x-twitter"></i>X / Twitter</a>`);
        if (project.socialLinks.website) links.push(`<a href="${project.socialLinks.website}" target="_blank" rel="noopener" class="btn btn-outline" style="gap:0.5rem;"><i class="fa-solid fa-globe"></i>Website</a>`);
        socialEl.innerHTML = links.join('');
      }
      show('project-social-section');
    }

    // Show content, hide loading
    if (loadingEl) hide('project-loading');
    if (contentEl) contentEl.style.display = '';

    // Trigger reveal animations
    setTimeout(() => {
      document.querySelectorAll('.reveal').forEach(el => el.classList.add('is-visible'));
    }, 100);

  } catch (err) {
    console.error('Portfolio: Failed to load project:', err);
    if (loadingEl) loadingEl.style.display = 'none';
    if (notFoundEl) notFoundEl.style.display = 'block';
  }
}

// === MAIN EXECUTION ===
window.addEventListener('DOMContentLoaded', async () => {
  const body = document.body;

  if (body.classList.contains('page-portfolio')) {
    await loadPortfolioPage();
  }

  if (body.classList.contains('page-index')) {
    if (document.getElementById('selected-work-grid')) {
      await loadFeaturedProjects();
    }
  }

  if (body.classList.contains('page-work-detail')) {
    await loadProjectDetail();
  }
});
